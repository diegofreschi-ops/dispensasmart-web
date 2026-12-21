import { type Product } from "./model";

/** Porting di SimilarProducts.kt: prodotti simili per codice a barre o parole del nome. */
export interface SimilarMatch { product: Product; sameBarcode: boolean; sharedWords: number }

const STOP = new Set([
  "di", "del", "dello", "della", "dei", "degli", "delle", "al", "allo", "alla", "ai", "agli", "alle",
  "con", "senza", "in", "per", "e", "ed", "da", "dal", "dalla", "il", "lo", "la", "le", "gli", "un", "una", "uno",
  "gr", "kg", "ml", "cl", "lt", "pz", "bio", "the",
]);

const stem = (w: string) => (w.length >= 4 && "aeiou".includes(w[w.length - 1]) ? w.slice(0, -1) : w);

export function similarWords(s: string): Set<string> {
  return new Set(
    s.toLowerCase().normalize("NFD").replace(/\p{M}+/gu, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w))
      .map(stem),
  );
}

export function findSimilar(all: Product[], name: string, barcode: string, excludeId: string | null, max = 8): SimilarMatch[] {
  const code = barcode.trim();
  const mine = similarWords(name);
  const out: SimilarMatch[] = [];
  for (const p of all) {
    if (p.id === excludeId || p.deletedAt > 0) continue;
    const same = !!code && p.barcode.trim() === code;
    let shared = 0;
    if (mine.size) for (const w of similarWords(p.name)) if (mine.has(w)) shared++;
    if (same || shared > 0) out.push({ product: p, sameBarcode: same, sharedWords: shared });
  }
  return out
    .sort((a, b) => Number(b.sameBarcode) - Number(a.sameBarcode) || b.sharedWords - a.sharedWords
      || a.product.expiryEpochDay - b.product.expiryEpochDay)
    .slice(0, max);
}
