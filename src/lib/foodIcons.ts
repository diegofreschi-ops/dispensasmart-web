import { DEFAULT_ICON, ICONS, type FoodIcon } from "./foodIconsData";
export { CATEGORIES, ICONS, DEFAULT_ICON } from "./foodIconsData";
export type { FoodIcon } from "./foodIconsData";

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9' ]/g, " ");

const compiled = ICONS.map((icon) => ({ icon, kws: icon.keywords.map((k) => normalize(k).trim()) }));
const byEmoji = new Map(ICONS.map((i) => [i.emoji, i]));

function firstWordStart(text: string, kw: string): number {
  let from = 0;
  for (;;) {
    const i = text.indexOf(kw, from);
    if (i < 0) return -1;
    const prev = text[i - 1];
    if (!prev || !/[a-z0-9]/.test(prev)) return i;
    from = i + 1;
  }
}

function bestIn(text: string): FoodIcon | null {
  const t = " " + normalize(text) + " ";
  let best: { icon: FoodIcon; index: number; len: number } | null = null;
  for (const { icon, kws } of compiled)
    for (const kw of kws) {
      if (!kw) continue;
      const idx = firstWordStart(t, kw);
      if (idx < 0) continue;
      // Vince la parola chiave che compare per prima (sostantivo principale), a parità la più lunga
      if (!best || idx < best.index || (idx === best.index && kw.length > best.len)) best = { icon, index: idx, len: kw.length };
    }
  return best?.icon ?? null;
}

/** Tutte le icone le cui parole chiave compaiono nel testo, in ordine di posizione (a parità la più lunga). */
function allIn(text: string): FoodIcon[] {
  const t = " " + normalize(text) + " ";
  const found: { icon: FoodIcon; index: number; len: number }[] = [];
  for (const { icon, kws } of compiled) {
    let best: { icon: FoodIcon; index: number; len: number } | null = null;
    for (const kw of kws) {
      if (!kw) continue;
      const idx = firstWordStart(t, kw);
      if (idx >= 0 && (!best || idx < best.index || (idx === best.index && kw.length > best.len))) best = { icon, index: idx, len: kw.length };
    }
    if (best) found.push(best);
  }
  return found.sort((a, b) => a.index - b.index || b.len - a.len).map((m) => m.icon);
}

/**
 * Icone suggerite per il selettore: la prima è quella di suggestIcon, poi le altre trovate nelle
 * parole del nome e della descrizione; se ne trova una sola si completa con icone della stessa categoria.
 */
export function iconSuggestions(name: string, description = "", max = 6): FoodIcon[] {
  const first = suggestIcon(name, description);
  if (first === DEFAULT_ICON) return [];
  const found = new Set<FoodIcon>([first, ...allIn(name), ...allIn(description)]);
  if (found.size < 2) ICONS.filter((i) => i.category === first.category).forEach((i) => found.add(i));
  return [...found].slice(0, max);
}

export function suggestIcon(name: string, description = ""): FoodIcon {
  return bestIn(name) ?? bestIn(description) ?? DEFAULT_ICON;
}

export function findIcon(emoji: string): FoodIcon {
  return byEmoji.get(emoji) ?? DEFAULT_ICON;
}

export function iconOf(p: { icon: string; name: string; description: string }): FoodIcon {
  return p.icon ? findIcon(p.icon) : suggestIcon(p.name, p.description);
}

/** Testo da usare dove si può mostrare solo un emoji (es. Calendario). */
export const iconText = (i: FoodIcon) => (i.jarColor ? "🫙" : i.bagColor ? "🛍️" : i.canColor ? "🥫" : i.bottleColor ? "🍶" : i.emoji);
