import { epochDayOfMillis, toUtcDate } from "./dates";
import { daysLeft, effectiveExpiry, isDeleted, isOpened, LOCATIONS, locationOf, type Product } from "./model";

/**
 * Esportazione dell'elenco in CSV, come su Android: separatore ";", date gg/mm/aaaa,
 * UTF-8 con BOM, così Excel e Fogli Google in italiano lo aprono bene.
 */
export const CSV_HEADER = [
  "Nome", "Marca", "Formato", "Quantità", "Posizione",
  "Scadenza", "Giorni rimasti", "Scadenza di etichetta",
  "Aperta", "Aperta il", "Scadenza da aperta",
  "Codice a barre", "Nutri-Score", "Descrizione", "Ingredienti",
  "Inserito il", "Ultima modifica", "Modificato da",
];

const pad = (n: number) => String(n).padStart(2, "0");
const dateOf = (ed: number) => { const d = toUtcDate(ed); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };
const dayOfMs = (ms: number) => (ms > 0 ? dateOf(epochDayOfMillis(ms)) : "");

function cell(v: string): string {
  const t = v.replace(/\r\n/g, "\n");
  return /[;"\n\r]/.test(t) || t !== t.trim() ? `"${t.replace(/"/g, '""')}"` : t;
}

/** Prodotti non eliminati, dal primo che scade. */
export function buildCsv(products: Product[], today?: number): string {
  const rows = products.filter((p) => !isDeleted(p))
    .sort((a, b) => effectiveExpiry(a) - effectiveExpiry(b) || a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
    .map((p) => [
      p.name, p.brand, p.packageSize, String(p.quantity), LOCATIONS[locationOf(p.location)].label,
      dateOf(effectiveExpiry(p)), String(daysLeft(p, today)), dateOf(p.expiryEpochDay),
      isOpened(p) ? "Sì" : "No", dayOfMs(p.openedAt),
      isOpened(p) && p.openedExpiryEpochDay > 0 ? dateOf(p.openedExpiryEpochDay) : "",
      p.barcode, (p.nutriscore ?? "").toUpperCase(), p.description, p.ingredients,
      dayOfMs(p.addedAt), dayOfMs(p.updatedAt), p.updatedBy ?? "",
    ]);
  return "\uFEFF" + [CSV_HEADER, ...rows].map((r) => r.map((c) => cell(c ?? "")).join(";")).join("\r\n") + "\r\n";
}

export const csvFileName = (d = new Date()) => `dispensa-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.csv`;

/** Apre la condivisione dell'iPhone (File, Mail, WhatsApp…); se non c'è, scarica il file. */
export async function shareCsv(products: Product[]): Promise<"shared" | "downloaded" | "cancelled"> {
  const file = new File([buildCsv(products)], csvFileName(), { type: "text/csv" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Dispensa Smart: elenco prodotti" }); return "shared"; }
    catch (e) { if ((e as Error).name === "AbortError") return "cancelled"; }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}
