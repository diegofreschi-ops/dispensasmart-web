import { endOfMonth, epochDayOf, isValidDate, todayEpochDay } from "./dates";

/** Porting di ExpiryDateParser.kt: estrae date di scadenza dal testo letto con l'OCR. */
export interface ParseResult { best: number; all: number[]; monthOnly: boolean }

const MONTHS: Record<string, number> = {
  GEN: 1, JAN: 1, FEB: 2, MAR: 3, APR: 4, MAG: 5, MAY: 5, GIU: 6, JUN: 6, LUG: 7, JUL: 7,
  AGO: 8, AUG: 8, SET: 9, SEP: 9, OTT: 10, OCT: 10, NOV: 11, DIC: 12, DEC: 12,
};
const MRX = Object.keys(MONTHS).join("|");
// spazi solo sulla stessa riga: una data non continua sulla riga successiva ("L239/20" e sotto "08/2021")
const SEP = String.raw`[ \t]*[./\-\\][ \t]*|[ \t]+`;
// Niente lookbehind (non supportato dai vecchi Safari): il gruppo 1 cattura il carattere precedente
const FULL_NUMERIC = new RegExp(String.raw`(^|\D)(\d{1,2})(?:${SEP})(\d{1,2})(?:${SEP})(\d{4}|\d{2})(?!\d)`, "g");
const FULL_TEXT = new RegExp(String.raw`(^|\D)(\d{1,2})[ \t]*[./\-]?[ \t]*(${MRX})[A-Z]*\.?[ \t]*[./\-]?[ \t]*(\d{4}|\d{2})(?!\d)`, "g");
const MONTH_YEAR = new RegExp(String.raw`(^|[^\d./\-])(\d{1,2})[ \t]*[./\-][ \t]*(\d{4}|\d{2})(?![\d./\-])`, "g");
const MONTH_YEAR_TEXT = new RegExp(String.raw`(^|[^\dA-Z])(${MRX})[A-Z]*\.?[ \t]*[./\-]?[ \t]*(\d{4}|\d{2})(?!\d)`, "g");

const OCR_FIX: Record<string, string> = { O: "0", Q: "0", D: "0", I: "1", "|": "1", "!": "1", Z: "2", S: "5", B: "8", G: "6" };

function fixOcr(s: string): string {
  const c = s.split("");
  const digitLike = (i: number) => i >= 0 && i < c.length && /[\d./-]/.test(c[i]);
  const isLetter = (i: number) => i >= 0 && i < c.length && /\p{L}/u.test(c[i]);
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < c.length; i++) {
      const r = OCR_FIX[c[i]];
      if (!r) continue;
      if ((digitLike(i - 1) || digitLike(i + 1)) && !(isLetter(i - 1) || isLetter(i + 1))) c[i] = r;
    }
  return c.join("");
}

const year = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));

function* matches(rx: RegExp, s: string) {
  rx.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(s))) {
    yield m;
    // il gruppo 1 consuma un carattere: riparti subito dopo di esso per non perdere match adiacenti
    rx.lastIndex = m.index + Math.max(1, m[1].length);
  }
}

export function parseExpiry(text: string, today = todayEpochDay()): ParseResult | null {
  const upper = text.toUpperCase();
  const fixed = fixOcr(upper);
  // anche prodotti scaduti da tempo (fino a 10 anni); la "L" del lotto non diventa un 1 ("L15/10/2023")
  const min = today - 10 * 366, max = today + 15 * 366;
  const ok = (d: number | null): d is number => d !== null && d >= min && d <= max;
  const mk = (y: string, m: number, d: number) => (isValidDate(year(y), m, d) ? epochDayOf(year(y), m, d) : null);
  const uniq = (a: number[]) => [...new Set(a)].sort((x, y) => y - x);

  const full: number[] = [];
  for (const m of matches(FULL_NUMERIC, fixed)) { const d = mk(m[4], +m[3], +m[2]); if (ok(d)) full.push(d); }
  for (const m of matches(FULL_TEXT, upper)) { const d = mk(m[4], MONTHS[m[3]], +m[2]); if (ok(d)) full.push(d); }
  if (full.length) { const all = uniq(full); return { best: all[0], all, monthOnly: false }; }

  const monthly: number[] = [];
  for (const m of matches(MONTH_YEAR, fixed)) { const mo = +m[2]; if (mo >= 1 && mo <= 12) { const d = endOfMonth(year(m[3]), mo); if (ok(d)) monthly.push(d); } }
  for (const m of matches(MONTH_YEAR_TEXT, upper)) { const d = endOfMonth(year(m[3]), MONTHS[m[2]]); if (ok(d)) monthly.push(d); }
  if (monthly.length) { const all = uniq(monthly); return { best: all[0], all, monthOnly: true }; }
  return null;
}
