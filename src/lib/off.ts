/** Open Food Facts: database aperto e gratuito, supporta le richieste dal browser (CORS). */
export interface ProductInfo {
  barcode: string; name: string; brand: string; description: string; ingredients: string;
  nutriscore: string; packageSize: string; imageUrl: string;
}
export type Lookup = { kind: "found"; info: ProductInfo } | { kind: "notfound" } | { kind: "error"; message: string };

const FIELDS = "product_name,product_name_it,generic_name,generic_name_it,brands,quantity,image_front_url,image_url,nutriscore_grade,ingredients_text_it,ingredients_text,categories";

export async function lookup(barcode: string): Promise<Lookup> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode.trim())}.json?lc=it&fields=${FIELDS}`, { signal: ctrl.signal });
    if (r.status === 404) return { kind: "notfound" };
    if (!r.ok) return { kind: "error", message: `Errore server (${r.status})` };
    const json = await r.json();
    if (json.status !== 1 || !json.product) return { kind: "notfound" };
    const p = json.product as Record<string, unknown>;
    const s = (...keys: string[]) => keys.map((k) => String(p[k] ?? "").trim()).find((v) => v) ?? "";
    const name = s("product_name_it", "product_name");
    const categories = s("categories").split(",").map((x) => x.trim()).filter((x) => x && !x.includes(":")).slice(-3).join(" · ");
    const description = s("generic_name_it", "generic_name") || categories;
    if (!name && !description) return { kind: "notfound" };
    const grade = s("nutriscore_grade").toLowerCase();
    return {
      kind: "found",
      info: {
        barcode, name: name || description, brand: s("brands").split(",")[0].trim(), description,
        ingredients: s("ingredients_text_it", "ingredients_text"),
        nutriscore: ["a", "b", "c", "d", "e"].includes(grade) ? grade : "",
        packageSize: s("quantity"), imageUrl: s("image_front_url", "image_url"),
      },
    };
  } catch {
    return { kind: "error", message: "Connessione non disponibile" };
  } finally {
    clearTimeout(t);
  }
}

export const webSearchUrl = (barcode: string, name = "") =>
  "https://www.google.com/search?q=" + encodeURIComponent([barcode, name].filter((x) => x.trim()).join(" "));
