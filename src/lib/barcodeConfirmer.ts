/**
 * Rende affidabile la lettura del codice a barre (come BarcodeConfirmer.kt su Android):
 * - scarta le letture EAN/UPC con cifra di controllo sbagliata;
 * - conferma un codice solo dopo `required` letture uguali;
 * - se dopo `timeoutMs` dalla prima lettura valida non c'è conferma, segnala una lettura incerta.
 */
export type ScanResult =
  | { kind: "ignored" }
  | { kind: "progress"; value: string; count: number; required: number }
  | { kind: "confirmed"; value: string }
  | { kind: "uncertain"; candidate: string };

export function gtinOk(v: string) {
  if (![8, 12, 13, 14].includes(v.length) || !/^\d+$/.test(v)) return false;
  const body = v.slice(0, -1).split("").reverse();
  const sum = body.reduce((s, c, i) => s + Number(c) * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(v[v.length - 1]);
}

export function upcEOk(v: string) {
  if (!/^[01]\d{7}$/.test(v)) return false;
  const ns = v[0], d = v.slice(1, 7), check = v[7];
  const mid = "012".includes(d[5]) ? `${d[0]}${d[1]}${d[5]}0000${d[2]}${d[3]}${d[4]}`
    : d[5] === "3" ? `${d[0]}${d[1]}${d[2]}00000${d[3]}${d[4]}`
    : d[5] === "4" ? `${d[0]}${d[1]}${d[2]}${d[3]}00000${d[4]}`
    : `${d[0]}${d[1]}${d[2]}${d[3]}${d[4]}0000${d[5]}`;
  return gtinOk(ns + mid + check);
}

export function isValidBarcode(v: string, format: string) {
  switch (format) {
    case "ean_13": case "ean_8": case "upc_a": return gtinOk(v);
    case "upc_e": return /^\d+$/.test(v) && (v.length !== 8 || upcEOk(v));
    default: return true;
  }
}

export class BarcodeConfirmer {
  private counts = new Map<string, number>();
  private last: string | null = null;
  private firstAt = 0;
  constructor(private required = 3, private timeoutMs = 4000) {}

  reset() { this.counts.clear(); this.last = null; this.firstAt = 0; }

  add(value: string | null | undefined, format: string, now: number): ScanResult {
    const v = value?.trim() ?? "";
    if (v && isValidBarcode(v, format)) {
      if (this.counts.size === 0) this.firstAt = now;
      const n = (this.counts.get(v) ?? 0) + 1;
      this.counts.set(v, n);
      this.last = v;
      if (n >= this.required) return { kind: "confirmed", value: v };
    }
    if (this.counts.size === 0) return { kind: "ignored" };
    if (now - this.firstAt >= this.timeoutMs) {
      const max = Math.max(...this.counts.values());
      const candidate = this.counts.get(this.last!) === max ? this.last! : [...this.counts].find(([, n]) => n === max)![0];
      return { kind: "uncertain", candidate };
    }
    return { kind: "progress", value: this.last!, count: this.counts.get(this.last!)!, required: this.required };
  }
}
