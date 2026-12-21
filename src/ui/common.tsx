import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { CATEGORIES, ICONS, type FoodIcon } from "../lib/foodIcons";

/** Immagine in elenco: la foto del prodotto se richiesta e disponibile, altrimenti l'icona. */
export function ProductAvatar({ icon, imageUrl, photo, size = 60 }: { icon: FoodIcon; imageUrl: string; photo: boolean; size?: number }) {
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { setFailed(false); setReady(false); }, [imageUrl]);
  if (!photo || !imageUrl || failed) return <FoodIconTile icon={icon} size={size} />;
  return (
    <div class="photo-tile" style={{ width: size, height: size, borderRadius: size * 0.28 }}>
      {!ready && <FoodIconTile icon={icon} size={size} />}
      <img src={imageUrl} alt="" loading="lazy" style={{ opacity: ready ? 1 : 0 }}
        onLoad={() => setReady(true)} onError={() => setFailed(true)} />
    </div>
  );
}

export function FoodIconTile({ icon, size = 60 }: { icon: FoodIcon; size?: number }) {
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const tint = CATEGORIES.find((c) => c.key === icon.category)?.tint ?? "#ECEFF1";
  return (
    <div class="food-icon" style={{ width: size, height: size, borderRadius: size * 0.28, background: dark ? "var(--surface-var)" : tint, fontSize: size * 0.5 }}>
      {icon.emoji}
    </div>
  );
}

export function Sheet({ onClose, children }: { onClose: () => void; children: ComponentChildren }) {
  return (
    <>
      <div class="scrim" onClick={onClose} />
      <div class="sheet" role="dialog"><div class="handle" />{children}</div>
    </>
  );
}

export function Dialog({ onClose, children }: { onClose: () => void; children: ComponentChildren }) {
  return (
    <>
      <div class="scrim" onClick={onClose} />
      <div class="dialog" role="alertdialog">{children}</div>
    </>
  );
}

export function IconPicker({ current, suggested, suggestions, onPick, onClose }: {
  current: string; suggested: FoodIcon; suggestions?: FoodIcon[]; onPick: (i: FoodIcon) => void; onClose: () => void;
}) {
  const list = suggestions?.length ? suggestions : [suggested];
  const Cell = ({ i }: { i: FoodIcon }) => (
    <button class={"icon-cell" + (i.emoji === current ? " on" : "")} onClick={() => onPick(i)}>
      <FoodIconTile icon={i} size={52} /><span>{i.label}</span>
    </button>
  );
  return (
    <Sheet onClose={onClose}>
      <h2>Scegli l'icona</h2>
      <div class="icon-grid">
        <div class="group-title">✨ {list.length > 1 ? "Suggerite dal nome" : "Suggerita dal nome"}</div>
        {list.map((i) => <Cell key={"s" + i.emoji} i={i} />)}
        {CATEGORIES.map((c) => (
          <>
            <div class="group-title">{c.label}</div>
            {ICONS.filter((i) => i.category === c.key).map((i) => <Cell key={c.key + i.emoji} i={i} />)}
          </>
        ))}
      </div>
    </Sheet>
  );
}

// ---- Snackbar globale con "Annulla"
type Snack = { text: string; action?: { label: string; run: () => void } } | null;
let pushSnack: (s: Snack) => void = () => {};
export const showSnack = (text: string, action?: { label: string; run: () => void }) => pushSnack({ text, action });

export function SnackHost() {
  const [snack, setSnack] = useState<Snack>(null);
  useEffect(() => { pushSnack = setSnack; }, []);
  useEffect(() => { if (!snack) return; const t = setTimeout(() => setSnack(null), 4500); return () => clearTimeout(t); }, [snack]);
  if (!snack) return null;
  return (
    <div class="snack">
      <div class="grow">{snack.text}</div>
      {snack.action && <button onClick={() => { snack.action!.run(); setSnack(null); }}>{snack.action.label}</button>}
    </div>
  );
}

// ---- Router minimale basato sull'hash
let leaveGuard: (() => boolean) | null = null;
/**
 * Impedisce di lasciare la pagina con il tasto/gesto "indietro" del browser:
 * se la funzione restituisce true la navigazione viene annullata (la pagina mostra la sua conferma).
 */
export function setLeaveGuard(g: (() => boolean) | null) { leaveGuard = g; }

export function useRoute() {
  const [hash, setHash] = useState(location.hash || "#/");
  useEffect(() => {
    let current = location.hash || "#/";
    const h = () => {
      const next = location.hash || "#/";
      if (next !== current && leaveGuard?.()) { history.pushState(null, "", current); return; }
      current = next;
      setHash(next);
    };
    addEventListener("hashchange", h);
    return () => removeEventListener("hashchange", h);
  }, []);
  return hash;
}
export const go = (to: string) => { location.hash = to; };
export const back = () => (history.length > 1 ? history.back() : go("#/"));
