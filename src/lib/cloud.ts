import { initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword, EmailAuthProvider, getAuth, linkWithCredential, onAuthStateChanged,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut as fbSignOut, type User,
} from "firebase/auth";
import {
  arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDocFromServer, getDocs, getDocsFromCache,
  getDoc, initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager, query, serverTimestamp,
  setDoc, updateDoc, where, limit, type Firestore,
} from "firebase/firestore";
import { firebaseConfig } from "./firebaseConfig";
import { fromData, toData, type Product } from "./model";

/**
 * Porting di Cloud.kt.
 * users/{uid}: { email, name, household } — households/{codice}: { members, memberNames, memberEmails } + products.
 * Firebase Authentication consente un solo account per indirizzo email: non possono esistere utenti doppi.
 */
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

export interface Account { uid: string; email: string }
export interface Member { name: string; email: string }

export class NotSignedInError extends Error {}
export class AuthError extends Error {}

const auth = () => getAuth(fb().app);
const toAccount = (u: User | null): Account | null => (u && !u.isAnonymous && u.email ? { uid: u.uid, email: u.email } : null);

/** Account email collegato (null = nessuno, oppure vecchio accesso anonimo). */
export function onAccount(cb: (a: Account | null) => void): () => void {
  return onAuthStateChanged(auth(), (u) => cb(toAccount(u)));
}

async function account(): Promise<Account> {
  const a = auth();
  await a.authStateReady();
  const acc = toAccount(a.currentUser);
  if (!acc) throw new NotSignedInError();
  return acc;
}
const uid = async () => (await account()).uid;

export const normalizeEmail = (e: string) => e.trim().toLowerCase();
export const isValidEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizeEmail(e));

function authError(e: unknown): Error {
  const code = (e as { code?: string })?.code ?? "";
  if (code === "auth/email-already-in-use") return new AuthError('Esiste già un account con questa email: usa "Accedi"');
  if (code === "auth/weak-password") return new AuthError("Password troppo debole: usa almeno 6 caratteri");
  if (code === "auth/invalid-email") return new AuthError("Indirizzo email non valido");
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-login-credentials"].includes(code))
    return new AuthError("Email o password non corrette");
  if (code === "auth/too-many-requests") return new AuthError("Troppi tentativi: riprova tra qualche minuto");
  if (code === "auth/operation-not-allowed") return new AuthError("L'accesso con email non è ancora attivo nel progetto Firebase");
  if (code === "auth/network-request-failed") return new Error("timeout");
  return e instanceof Error ? e : new Error(String(e));
}

const users = (id: string) => doc(fb().db, "users", id);

/** Crea un account. Un vecchio accesso anonimo viene "promosso" mantenendo lo stesso identificativo. */
export const register = (email: string, password: string, name: string) => withTimeout((async () => {
  const mail = normalizeEmail(email);
  const a = auth();
  await a.authStateReady();
  try {
    if (a.currentUser?.isAnonymous) await linkWithCredential(a.currentUser, EmailAuthProvider.credential(mail, password));
    else await createUserWithEmailAndPassword(a, mail, password);
  } catch (e) { throw authError(e); }
  const acc = await account();
  await setDoc(users(acc.uid), { email: acc.email, name, updatedAt: serverTimestamp() }, { merge: true });
  return acc;
})());

/** Accede a un account esistente e restituisce il profilo salvato. */
export const signIn = (email: string, password: string) => withTimeout((async () => {
  try { await signInWithEmailAndPassword(auth(), normalizeEmail(email), password); }
  catch (e) { throw authError(e); }
  const acc = await account();
  let profile: { name?: string; household?: string } = {};
  try { profile = (await getDocFromServer(users(acc.uid))).data() ?? {}; } catch { /* nessun profilo */ }
  return { account: acc, profile };
})());

export const resetPassword = (email: string) => withTimeout((async () => {
  try { await sendPasswordResetEmail(auth(), normalizeEmail(email)); } catch (e) { throw authError(e); }
})());

export const signOut = () => fbSignOut(auth());

function setProfileHousehold(acc: Account, code: string | null) {
  setDoc(users(acc.uid), { email: acc.email, household: code ?? deleteField() }, { merge: true }).catch(() => {});
}

/** true se l'account è ancora membro della dispensa. */
export async function isMember(code: string): Promise<boolean> {
  try {
    const me = await uid();
    return ((await getDoc(household(code))).get("members") as string[] | undefined ?? []).includes(me);
  } catch { return false; }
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
  const acc = await account();
  const me = acc.uid;
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    if (!(await getDocFromServer(household(code))).exists()) {
      await setDoc(household(code), {
        members: [me], memberNames: { [me]: name }, memberEmails: { [me]: acc.email }, createdAt: serverTimestamp(),
      });
      setProfileHousehold(acc, code);
      return code;
    }
  }
  throw new Error("Impossibile creare il codice");
})());

export const joinHousehold = (raw: string, name: string) => withTimeout((async () => {
  const code = normalizeCode(raw);
  if (code.length !== 9) throw new InvalidCodeError();
  const acc = await account();
  const me = acc.uid;
  if (!(await getDocFromServer(household(code))).exists()) throw new InvalidCodeError();
  await updateDoc(household(code), { members: arrayUnion(me), [`memberNames.${me}`]: name, [`memberEmails.${me}`]: acc.email });
  setProfileHousehold(acc, code);
  return code;
})());

/** Il nome è modificabile; l'identità resta l'email dell'account. */
export async function updateName(code: string | null, name: string) {
  let acc: Account;
  try { acc = await account(); } catch { return; }
  setDoc(users(acc.uid), { email: acc.email, name, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
  if (code) updateDoc(household(code), { [`memberNames.${acc.uid}`]: name, [`memberEmails.${acc.uid}`]: acc.email }).catch(() => {});
}

export async function leaveHousehold(code: string) {
  const acc = await account();
  const me = acc.uid;
  updateDoc(household(code), {
    members: arrayRemove(me), [`memberNames.${me}`]: deleteField(), [`memberEmails.${me}`]: deleteField(),
  }).catch(() => {});
  setProfileHousehold(acc, null);
}

export function observeHousehold(code: string, cb: (members: Member[]) => void): () => void {
  let unsub = () => {};
  let cancelled = false;
  uid().then(() => {
    if (cancelled) return;
    unsub = onSnapshot(household(code), (s) => {
      const ids = (s.get("members") as string[] | undefined) ?? [];
      const names = (s.get("memberNames") as Record<string, string> | undefined) ?? {};
      const emails = (s.get("memberEmails") as Record<string, string> | undefined) ?? {};
      cb(ids.map((id) => ({ name: names[id] ?? "", email: emails[id] ?? "" })).sort((a, b) => a.name.localeCompare(b.name, "it")));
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
  }).catch((e) => cb({
    items: [], pending: false, fromCache: true,
    error: e instanceof NotSignedInError ? "Accedi con la tua email per vedere la dispensa condivisa" : "Connessione a Firebase non riuscita",
  }));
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
