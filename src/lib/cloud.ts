import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import {
  arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDocFromServer, getDocs, getDocsFromCache,
  initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager, query, serverTimestamp,
  setDoc, updateDoc, where, limit, type Firestore,
} from "firebase/firestore";
import { firebaseConfig } from "./firebaseConfig";
import { fromData, toData, type Product } from "./model";

/** Porting di Cloud.kt: households/{codice} con sotto-collezione products. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TIMEOUT = 20_000;

let _db: Firestore | null = null;
const app = () => initializeApp(firebaseConfig);
let _app: ReturnType<typeof initializeApp> | null = null;
function fb() {
  if (!_app) {
    _app = app();
    try {
      _db = initializeFirestore(_app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    } catch {
      _db = initializeFirestore(_app, {});
    }
  }
  return { app: _app, db: _db! };
}

async function uid(): Promise<string> {
  const auth = getAuth(fb().app);
  await auth.authStateReady();
  return auth.currentUser?.uid ?? (await signInAnonymously(auth)).user.uid;
}

const household = (code: string) => doc(fb().db, "households", code);
const products = (code: string) => collection(fb().db, "households", code, "products");

export class InvalidCodeError extends Error {}

export const normalizeCode = (c: string) => c.toUpperCase().split("").filter((x) => ALPHABET.includes(x)).join("");
export const formatCode = (c: string) => c.match(/.{1,3}/g)?.join("-") ?? c;

function newCode() {
  const a = new Uint32Array(9);
  crypto.getRandomValues(a);
  return Array.from(a, (x) => ALPHABET[x % ALPHABET.length]).join("");
}

function withTimeout<T>(p: Promise<T>): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), TIMEOUT))]);
}

export const createHousehold = (name: string) => withTimeout((async () => {
  const me = await uid();
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    if (!(await getDocFromServer(household(code))).exists()) {
      await setDoc(household(code), { members: [me], memberNames: { [me]: name }, createdAt: serverTimestamp() });
      return code;
    }
  }
  throw new Error("Impossibile creare il codice");
})());

export const joinHousehold = (raw: string, name: string) => withTimeout((async () => {
  const code = normalizeCode(raw);
  if (code.length !== 9) throw new InvalidCodeError();
  const me = await uid();
  if (!(await getDocFromServer(household(code))).exists()) throw new InvalidCodeError();
  await updateDoc(household(code), { members: arrayUnion(me), [`memberNames.${me}`]: name });
  return code;
})());

export async function updateName(code: string, name: string) {
  const me = await uid();
  updateDoc(household(code), { [`memberNames.${me}`]: name }).catch(() => {});
}

export async function leaveHousehold(code: string) {
  const me = await uid();
  updateDoc(household(code), { members: arrayRemove(me), [`memberNames.${me}`]: deleteField() }).catch(() => {});
}

export function observeHousehold(code: string, cb: (members: string[]) => void): () => void {
  let unsub = () => {};
  let cancelled = false;
  uid().then(() => {
    if (cancelled) return;
    unsub = onSnapshot(household(code), (s) => {
      const names = Object.values((s.get("memberNames") as Record<string, string>) ?? {}).filter((x) => typeof x === "string");
      cb(names.sort((a, b) => a.localeCompare(b, "it")));
    }, () => cb([]));
  }).catch(() => cb([]));
  return () => { cancelled = true; unsub(); };
}

export interface CloudSnapshot { items: Product[]; pending: boolean; fromCache: boolean; error?: string }

export function observeProducts(code: string, cb: (s: CloudSnapshot) => void): () => void {
  let unsub = () => {};
  let cancelled = false;
  uid().then(() => {
    if (cancelled) return;
    unsub = onSnapshot(products(code), { includeMetadataChanges: true }, (snap) => {
      cb({
        items: snap.docs.map((d) => fromData(d.id, d.data())),
        pending: snap.metadata.hasPendingWrites,
        fromCache: snap.metadata.fromCache,
      });
    }, () => cb({ items: [], pending: false, fromCache: false, error: "Accesso alla dispensa condivisa non riuscito" }));
  }).catch(() => cb({ items: [], pending: false, fromCache: true, error: "Connessione a Firebase non riuscita" }));
  return () => { cancelled = true; unsub(); };
}

export async function getAll(code: string): Promise<Product[]> {
  await uid();
  try { return (await getDocs(products(code))).docs.map((d) => fromData(d.id, d.data())); }
  catch { return (await getDocsFromCache(products(code))).docs.map((d) => fromData(d.id, d.data())); }
}

export async function findByBarcode(code: string, barcode: string): Promise<Product | null> {
  try {
    const s = await getDocs(query(products(code), where("barcode", "==", barcode), limit(1)));
    return s.docs[0] ? fromData(s.docs[0].id, s.docs[0].data()) : null;
  } catch { return null; }
}

/** Scritture senza attendere il server: applicate subito in locale e inviate appena c'è rete. */
export function put(code: string, p: Product) { setDoc(doc(products(code), p.id), toData(p)).catch(() => {}); }
export function remove(code: string, id: string) { deleteDoc(doc(products(code), id)).catch(() => {}); }
