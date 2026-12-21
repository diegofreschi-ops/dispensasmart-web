import { todayEpochDay } from "./dates";

export type LocationKey = "FRIGO" | "FREEZER" | "DISPENSA";
export const LOCATIONS: Record<LocationKey, { label: string; emoji: string }> = {
  FRIGO: { label: "Frigo", emoji: "🧊" },
  FREEZER: { label: "Freezer", emoji: "❄️" },
  DISPENSA: { label: "Dispensa", emoji: "🥫" },
};
export const locationOf = (s: string): LocationKey => (s in LOCATIONS ? (s as LocationKey) : "DISPENSA");

/** Stesso schema dell'app Android (Product.kt) e dei documenti Firestore. */
export interface Product {
  id: string; name: string; brand: string; barcode: string; description: string; ingredients: string;
  nutriscore: string; packageSize: string; imageUrl: string; quantity: number; location: string;
  expiryEpochDay: number; addedAt: number; updatedAt: number; updatedBy: string; icon: string;
  /** Quando è stato spostato negli eliminati (0 = non eliminato) */
  deletedAt: number;
  /** Quando è stata aperta la confezione (0 = chiusa) */
  openedAt: number;
  /** Scadenza a confezione aperta (epoch day); vale solo se la confezione è aperta, mai oltre l'etichetta */
  openedExpiryEpochDay: number;
}

export const isDeleted = (p: Product) => (p.deletedAt ?? 0) > 0;
export const isOpened = (p: Product) => (p.openedAt ?? 0) > 0;

export const newId = () =>
  (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
  "xxxxxxxxxxxx4xxxyxxxxxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });

export const emptyProduct = (): Product => ({
  id: newId(), name: "", brand: "", barcode: "", description: "", ingredients: "", nutriscore: "",
  packageSize: "", imageUrl: "", quantity: 1, location: "DISPENSA", expiryEpochDay: 0,
  addedAt: Date.now(), updatedAt: Date.now(), updatedBy: "", icon: "", deletedAt: 0, openedAt: 0,
  openedExpiryEpochDay: 0,
});

/** Scadenza da considerare: etichetta se chiusa, confezione aperta (limitata all'etichetta) se aperta. */
export const effectiveExpiry = (p: Product) =>
  isOpened(p) && (p.openedExpiryEpochDay ?? 0) > 0 ? Math.min(p.openedExpiryEpochDay, p.expiryEpochDay) : p.expiryEpochDay;

export const daysLeft = (p: Product, today = todayEpochDay()) => effectiveExpiry(p) - today;

export function fromData(id: string, d: Record<string, unknown>): Product {
  const s = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : "");
  const n = (k: string, def = 0) => (typeof d[k] === "number" ? (d[k] as number) : def);
  return {
    id, name: s("name"), brand: s("brand"), barcode: s("barcode"), description: s("description"),
    ingredients: s("ingredients"), nutriscore: s("nutriscore"), packageSize: s("packageSize"), imageUrl: s("imageUrl"),
    quantity: n("quantity", 1), location: s("location"), expiryEpochDay: n("expiryEpochDay"), addedAt: n("addedAt"),
    updatedAt: n("updatedAt"), updatedBy: s("updatedBy"), icon: s("icon"), deletedAt: n("deletedAt"), openedAt: n("openedAt"),
    openedExpiryEpochDay: n("openedExpiryEpochDay") || n("expiryEpochDay"),
  };
}

export function toData(p: Product): Record<string, unknown> {
  const { id: _id, ...rest } = p;
  // Firestore (Android) salva i numeri come interi
  return { ...rest, quantity: Math.round(p.quantity), expiryEpochDay: Math.round(p.expiryEpochDay),
    openedExpiryEpochDay: Math.round(p.openedExpiryEpochDay || p.expiryEpochDay) };
}
