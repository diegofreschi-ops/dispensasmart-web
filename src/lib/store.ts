import { useEffect, useState } from "preact/hooks";
import * as cloud from "./cloud";
import { fromData, type Product } from "./model";

export type SyncState = "local" | "synced" | "pending" | "offline" | { error: string };

/** listPhotos: nell'elenco la foto scaricata da internet (se c'è) al posto dell'icona */
/** compactList: stile elenco compatto (una riga per prodotto); salvato nel telefono, resta dopo il riavvio */
/** textSize: dimensione del testo nell'elenco; uiLevel: nel resto dell'interfaccia (indice in UI_TEXT_SCALES, UI_TEXT_DEFAULT = normale) */
interface Prefs { leadDays: number; household: string | null; userName: string; listPhotos: boolean; compactList: boolean; textSize: number; uiLevel: number; tapReadOnly: boolean }
export const LIST_TEXT_SCALES = [0.72, 0.85, 1, 1.15, 1.3];
export const LIST_TEXT_LABELS = ["Molto piccolo", "Piccolo", "Normale", "Grande", "Molto grande"];
/** "Testo interfaccia": solo livelli più piccoli del normale */
export const UI_TEXT_SCALES = [0.55, 0.62, 0.72, 0.85, 1];
export const UI_TEXT_LABELS = ["Minimo", "Piccolissimo", "Molto piccolo", "Piccolo", "Normale"];
export const UI_TEXT_DEFAULT = 4;
interface State {
  products: Product[] | null; sync: SyncState; prefs: Prefs; members: cloud.Member[];
  /** undefined = non ancora noto, null = nessun account email */
  account: cloud.Account | null | undefined;
}

const LS_PRODUCTS = "ds.products";
const LS_PREFS = "ds.prefs";

const loadPrefs = (): Prefs => {
  const saved = JSON.parse(localStorage.getItem(LS_PREFS) ?? "{}");
  // la vecchia scala (listText) partiva da "Piccolo": la stessa scelta è una posizione più avanti
  if (saved.textSize === undefined && typeof saved.listText === "number") saved.textSize = saved.listText + 1;
  delete saved.listText;
  // "Testo interfaccia": la vecchia scala (0,72…1,3) aveva "Molto piccolo" in posizione 0, ora è la 2;
  // "Grande" e "Molto grande" non ci sono più e diventano "Normale"
  if (saved.uiLevel === undefined && typeof saved.uiTextSize === "number") saved.uiLevel = Math.min(UI_TEXT_DEFAULT, saved.uiTextSize + 2);
  delete saved.uiTextSize;
  return { leadDays: 3, household: null, userName: "", listPhotos: false, compactList: false, textSize: 2, uiLevel: UI_TEXT_DEFAULT, tapReadOnly: true, ...saved };
};
// passa da fromData: i prodotti salvati da versioni precedenti ricevono i campi nuovi
const loadLocal = (): Product[] => (JSON.parse(localStorage.getItem(LS_PRODUCTS) ?? "[]") as Product[]).map(({ id, ...d }) => fromData(id, d));
const saveLocal = (list: Product[]) => localStorage.setItem(LS_PRODUCTS, JSON.stringify(list));

let state: State = { products: null, sync: "local", prefs: loadPrefs(), members: [], account: undefined };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };

let unsubProducts: () => void = () => {};
let unsubMembers: () => void = () => {};

let authWatched = false;
/** Avvia (una sola volta) l'ascolto dell'account Firebase; quando cambia, ricollega la dispensa condivisa. */
export function watchAccount() {
  if (authWatched) return;
  authWatched = true;
  cloud.onAccount((account) => {
    const changed = account?.uid !== state.account?.uid;
    set({ account });
    if (changed && state.prefs.household) connect();
  });
}

function connect() {
  unsubProducts(); unsubMembers();
  const code = state.prefs.household;
  if (!code) {
    set({ products: loadLocal(), sync: "local", members: [] });
    return;
  }
  watchAccount();
  set({ products: null, sync: "offline" });
  unsubProducts = cloud.observeProducts(code, (s) => set({
    products: s.items,
    sync: s.error ? { error: s.error } : s.pending ? "pending" : s.fromCache ? "offline" : "synced",
  }));
  unsubMembers = cloud.observeHousehold(code, (members) => set({ members }));
}

export function setPrefs(patch: Partial<Prefs>) {
  const prev = state.prefs.household;
  const prefs = { ...state.prefs, ...patch };
  localStorage.setItem(LS_PREFS, JSON.stringify(prefs));
  set({ prefs });
  if (prefs.household !== prev) connect();
}

export const getState = () => state;

export function useStore(): State {
  const [, force] = useState(0);
  useEffect(() => { const l = () => force((x) => x + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  return state;
}

/** Sorgente unica dei prodotti: locale oppure Firestore se collegati a una dispensa condivisa. */
export const repo = {
  get(id: string) { return state.products?.find((p) => p.id === id) ?? null; },
  async findByBarcode(barcode: string) {
    const local = state.products?.find((p) => p.barcode === barcode);
    if (local) return local;
    const code = state.prefs.household;
    return code ? cloud.findByBarcode(code, barcode) : null;
  },
  upsert(p: Product, stamp = true) {
    const q = stamp ? { ...p, updatedAt: Date.now(), updatedBy: state.prefs.userName } : p;
    const code = state.prefs.household;
    if (code) cloud.put(code, q);
    else {
      const list = loadLocal().filter((x) => x.id !== q.id).concat(q);
      saveLocal(list);
      set({ products: list });
    }
  },
  /** Sposta il prodotto negli eliminati (sincronizzato con la famiglia). */
  trash(p: Product) { this.upsert({ ...p, deletedAt: Date.now() }); },
  /** Riporta in dispensa un prodotto eliminato. */
  untrash(p: Product) { this.upsert({ ...p, deletedAt: 0 }); },
  /** Cancellazione definitiva. */
  deleteForever(p: Product) {
    const code = state.prefs.household;
    if (code) cloud.remove(code, p.id);
    else {
      const list = loadLocal().filter((x) => x.id !== p.id);
      saveLocal(list);
      set({ products: list });
    }
  },
  localCount: () => loadLocal().length,
  /** Unisce i prodotti locali nella dispensa condivisa e svuota l'archivio locale. */
  moveLocalToCloud(code: string) { loadLocal().forEach((p) => cloud.put(code, p)); saveLocal([]); },
  /** Uscendo dalla condivisione resta una copia dei prodotti sul dispositivo. */
  async copyCloudToLocal(code: string) { try { saveLocal(await cloud.getAll(code)); } catch { /* offline */ } },
};

connect();
