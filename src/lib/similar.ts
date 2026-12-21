import { effectiveExpiry, type Product } from "./model";

/** Porting di SimilarProducts.kt. */
export interface SimilarMatch { product: Product; sameBarcode: boolean }

export const normalizeName = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Prodotti simili: stesso codice a barre oppure, se il prodotto non ha il codice,
 * stesso identico nome (senza distinguere maiuscole/minuscole e spazi in più).
 */
export function findSimilar(all: Product[], name: string, barcode: string, excludeId: string | null, max = 20): SimilarMatch[] {
  const code = barcode.trim();
  const n = normalizeName(name);
  if (!code && !n) return [];
  return all
    .filter((p) => p.id !== excludeId && !(p.deletedAt > 0))
    .filter((p) => (code ? p.barcode.trim() === code : normalizeName(p.name) === n))
    .sort((a, b) => effectiveExpiry(a) - effectiveExpiry(b))
    .slice(0, max)
    .map((product) => ({ product, sameBarcode: !!code }));
}
