import { useEffect, useState } from "preact/hooks";
import { effectiveExpiry, isDeleted, LOCATIONS, locationOf, type LocationKey, type Product } from "./model";

/**
 * Controllo giacenze: copia provvisoria dell'elenco. Si segnano i prodotti trovati;
 * alla fine restano i non trovati, che si possono spostare negli eliminati.
 * Resta salvato sul dispositivo finché non viene chiuso.
 */
export interface StockCheck {
  /** Posizione controllata (null = tutto) */
  location: LocationKey | null;
  startedAt: number;
  /** Prodotti inclusi all'avvio, nell'ordine dell'elenco */
  ids: string[];
  /** Prodotti trovati: id → quantità trovata */
  found: Record<string, number>;
  finished: boolean;
  /** Quantità corrette alla fine (per il riepilogo) */
  adjusted: { name: string; from: number; to: number }[];
}

export const checkLabel = (c: StockCheck) => (c.location ? LOCATIONS[c.location].label : "Tutto");

export function startCheck(products: Product[], location: LocationKey | null, now = Date.now()): StockCheck {
  const ids = products.filter((p) => !isDeleted(p) && (location === null || locationOf(p.location) === location))
    .sort((a, b) => effectiveExpiry(a) - effectiveExpiry(b) || a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
    .map((p) => p.id);
  return { location, startedAt: now, ids, found: {}, finished: false, adjusted: [] };
}

/** Prodotti del controllo ancora in elenco (quelli eliminati nel frattempo non contano). */
export function included(c: StockCheck, products: Product[]) {
  const byId = new Map(products.filter((p) => !isDeleted(p)).map((p) => [p.id, p]));
  return c.ids.map((id) => byId.get(id)).filter((p): p is Product => !!p);
}
export const pendingOf = (c: StockCheck, products: Product[]) => included(c, products).filter((p) => !(p.id in c.found));
export const foundOf = (c: StockCheck, products: Product[]) => included(c, products).filter((p) => p.id in c.found);
export const markFound = (c: StockCheck, id: string, qty: number): StockCheck => ({ ...c, found: { ...c.found, [id]: qty } });
export function unmark(c: StockCheck, id: string): StockCheck { const found = { ...c.found }; delete found[id]; return { ...c, found }; }

/** Quantità da correggere alla fine: trovati meno pezzi di quelli in elenco. */
export const corrections = (c: StockCheck, products: Product[]) =>
  foundOf(c, products).filter((p) => c.found[p.id] >= 1 && c.found[p.id] < p.quantity).map((p) => ({ p, qty: c.found[p.id] }));

// ---- salvataggio sul dispositivo ----
const KEY = "ds.stockCheck";
let current: StockCheck | null = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } })();
const subs = new Set<() => void>();

export const getCheck = () => current;
export function setCheck(c: StockCheck | null) {
  current = c;
  if (c) localStorage.setItem(KEY, JSON.stringify(c)); else localStorage.removeItem(KEY);
  subs.forEach((f) => f());
}
export const updateCheck = (f: (c: StockCheck) => StockCheck) => { if (current) setCheck(f(current)); };
export function useStockCheck() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return current;
}
