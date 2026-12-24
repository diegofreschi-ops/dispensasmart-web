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
      {icon.jarColor ? <JarGlyph color={icon.jarColor} size={size} />
        : icon.bottleColor ? <BottleGlyph color={icon.bottleColor} size={size} />
        : icon.canColor ? <CanGlyph color={icon.canColor} size={size} />
        : icon.bagColor ? <BagGlyph color={icon.bagColor} seeds={!!icon.bagSeeds} size={size} /> : icon.emoji}
    </div>
  );
}

/** Vasetto di vetro con tappo dorato, contenuto colorato ed etichetta (come nell'app Android). */
export function JarGlyph({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size * 0.58} height={size * 0.7} viewBox="0 0 58 70" aria-hidden="true" style={{ display: "block" }}>
      <rect x="8" y="17" width="42" height="52" rx="9" fill="#fff" fill-opacity="0.75" />
      <rect x="11" y="27.4" width="36" height="38.6" rx="7" fill={color} />
      <rect x="11" y="40.4" width="36" height="13.5" rx="1.7" fill="#FFFBF0" />
      <line x1="18.6" y1="47.2" x2="39.4" y2="47.2" stroke={color} stroke-opacity="0.55" stroke-width="2.4" stroke-linecap="round" />
      <line x1="13.8" y1="24" x2="13.8" y2="32.4" stroke="#fff" stroke-opacity="0.7" stroke-width="2.9" stroke-linecap="round" />
      <rect x="8" y="17" width="42" height="52" rx="9" fill="none" stroke="#90A4AE" stroke-width="2.6" />
      <rect x="10.4" y="1.4" width="37.2" height="14" rx="3.5" fill="#C79A2E" />
      {[19.7, 29, 38.3].map((x) => <line x1={x} y1="3.5" x2={x} y2="13.3" stroke="#9C7621" stroke-width="1.7" />)}
    </svg>
  );
}

const BOTTLE = "M22 9L36 9L36 19C36 24 50 25 50 34L50 60Q50 68 42 68L16 68Q8 68 8 60L8 34C8 25 22 24 22 19Z";
/** Bottiglietta di vetro trasparente con tappo di sughero e contenuto colorato (come nell'app Android). */
export function BottleGlyph({ color, size }: { color: string; size: number }) {
  const clip = "bt" + color.slice(1);
  return (
    <svg width={size * 0.5} height={size * 0.72} viewBox="0 0 58 70" preserveAspectRatio="none" aria-hidden="true" style={{ display: "block" }}>
      <defs><clipPath id={clip}><path d={BOTTLE} /></clipPath></defs>
      <path d={BOTTLE} fill="#E3F2FD" fill-opacity="0.5" />
      <g clip-path={`url(#${clip})`}>
        <rect x="0" y="33" width="58" height="40" fill={color} fill-opacity="0.88" />
        <line x1="8" y1="33.5" x2="50" y2="33.5" stroke={shade(color, 0.4)} stroke-width="2" />
        <rect x="42" y="20" width="10" height="50" fill="#000" fill-opacity="0.1" />
      </g>
      <line x1="14" y1="38" x2="14" y2="60" stroke="#fff" stroke-opacity="0.85" stroke-width="3" stroke-linecap="round" />
      <line x1="25.5" y1="11.5" x2="25.5" y2="18" stroke="#fff" stroke-opacity="0.85" stroke-width="2" stroke-linecap="round" />
      <path d={BOTTLE} fill="none" stroke="#90A4AE" stroke-width="2.2" stroke-linejoin="round" />
      <rect x="20.5" y="8" width="17" height="4" rx="1.5" fill="#B0BEC5" />
      <rect x="23" y="1.5" width="12" height="8" rx="2" fill="#C8A27A" stroke="#8D6E63" stroke-width="1.2" />
      <circle cx="27" cy="4.5" r="0.9" fill="#8D6E63" fill-opacity="0.5" />
      <circle cx="31.5" cy="6.5" r="0.9" fill="#8D6E63" fill-opacity="0.5" />
    </svg>
  );
}

/** Latta di conserve: coperchio e fondo di metallo, etichetta colorata con una fascia chiara (come nell'app Android). */
export function CanGlyph({ color, size }: { color: string; size: number }) {
  const dark = shade(color, -0.3), metal = "#B0BEC5", metalDark = "#78909C", metalLight = "#ECEFF1";
  return (
    <svg width={size * 0.62} height={size * 0.7} viewBox="0 0 62 70" aria-hidden="true" style={{ display: "block" }}>
      <ellipse cx="31" cy="64" rx="24" ry="5" fill={metalDark} />
      <rect x="7" y="9" width="48" height="55" fill={metal} />
      <rect x="7" y="17" width="48" height="39" fill={color} />
      <rect x="7" y="29" width="48" height="15" fill="#FFFBF0" />
      <line x1="19" y1="36.5" x2="43" y2="36.5" stroke={color} stroke-opacity="0.6" stroke-width="2.6" stroke-linecap="round" />
      <line x1="7" y1="17" x2="55" y2="17" stroke={dark} stroke-width="1.2" />
      <line x1="7" y1="56" x2="55" y2="56" stroke={dark} stroke-width="1.2" />
      {[11.5, 14.5, 58.5, 61.5].map((y) => <line x1="7" y1={y} x2="55" y2={y} stroke={metalDark} stroke-opacity="0.6" stroke-width="1" />)}
      <rect x="46" y="9" width="9" height="55" fill="#000" fill-opacity="0.14" />
      <rect x="12" y="9" width="4" height="55" fill="#fff" fill-opacity="0.35" />
      <line x1="7" y1="9" x2="7" y2="64" stroke={metalDark} stroke-width="1.6" />
      <line x1="55" y1="9" x2="55" y2="64" stroke={metalDark} stroke-width="1.6" />
      <path d="M7 64A24 5 0 0 0 55 64" fill="none" stroke={metalDark} stroke-width="1.6" />
      <ellipse cx="31" cy="9" rx="24" ry="5" fill={metalLight} />
      <ellipse cx="31" cy="9" rx="20" ry="3.4" fill={metal} />
      <ellipse cx="31" cy="9" rx="24" ry="5" fill="none" stroke={metalDark} stroke-width="1.6" />
      <rect x="25" y="6.6" width="12" height="4.4" rx="2.2" fill={metalLight} stroke={metalDark} stroke-width="1" />
    </svg>
  );
}

/** Mescola un colore "#RRGGBB" con il nero (amount < 0) o il bianco (amount > 0). */
function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16), t = amount < 0 ? 0 : 255, a = Math.abs(amount);
  const ch = (v: number) => Math.round(v + (t - v) * a).toString(16).padStart(2, "0");
  return "#" + ch(n >> 16) + ch((n >> 8) & 255) + ch(n & 255);
}
const BAG_BODY = "M11 13L47 13C48 30 51 45 51 61Q51 68 44 68L14 68Q7 68 7 61C7 45 10 30 11 13Z";
/** Posizioni dei semi (x, y, tonalità: 0 scura, 1 chiara), come nell'app Android. */
const SEEDS: [number, number, number][] = [
  [13, 47, 0], [19, 44, 1], [25, 47, 0], [31, 44, 1], [37, 47, 0], [43, 44, 1],
  [16, 52, 1], [22, 50, 0], [28, 52, 1], [34, 50, 0], [40, 52, 1], [46, 50, 0],
  [12, 57, 0], [19, 56, 1], [25, 58, 0], [31, 56, 1], [37, 58, 0], [44, 56, 1],
  [15, 63, 1], [22, 62, 0], [29, 64, 1], [36, 62, 0], [42, 64, 1],
];

/**
 * Sacchetto chiuso in alto da una saldatura zigrinata: tutto colorato con un'etichetta,
 * oppure ([seeds]) trasparente e riempito da metà in giù di semi del colore indicato.
 */
export function BagGlyph({ color, seeds, size }: { color: string; seeds: boolean; size: number }) {
  const dark = shade(color, -0.28), light = shade(color, 0.35);
  const clip = "bag" + color.slice(1);
  const crimps = [13, 17, 21, 25, 29, 33, 37, 41, 45];
  return (
    <svg width={size * 0.58} height={size * 0.7} viewBox="0 0 58 70" aria-hidden="true" style={{ display: "block" }}>
      {seeds ? (<>
        <defs><clipPath id={clip}><path d={BAG_BODY} /></clipPath></defs>
        <path d={BAG_BODY} fill="#E3F2FD" fill-opacity="0.55" />
        <g clip-path={`url(#${clip})`}>
          <path d="M0 42Q10 39 20 42Q30 45 40 41Q50 38 58 42L58 70L0 70Z" fill={color} />
          {SEEDS.map(([x, y, t]) => <ellipse cx={x} cy={y} rx="2.2" ry="1.6" fill={t ? light : dark} fill-opacity={t ? 0.8 : 0.55} />)}
        </g>
        <path d={BAG_BODY} fill="none" stroke="#90A4AE" stroke-width="2.4" stroke-linejoin="round" />
      </>) : (<>
        <path d={BAG_BODY} fill={color} />
        <rect x="15" y="33" width="28" height="17" rx="3" fill="#FFFBF0" />
        <line x1="20" y1="41.5" x2="38" y2="41.5" stroke={color} stroke-opacity="0.6" stroke-width="2.4" stroke-linecap="round" />
        <path d={BAG_BODY} fill="none" stroke={dark} stroke-width="2.4" stroke-linejoin="round" />
      </>)}
      <line x1="14" y1="19" x2="12.6" y2="33" stroke="#fff" stroke-opacity={seeds ? 0.9 : 0.45} stroke-width="2.6" stroke-linecap="round" />
      <rect x="9" y="6" width="40" height="8" rx="1.5" fill={seeds ? "#CFD8DC" : dark} />
      {crimps.map((x) => <line x1={x} y1="7.5" x2={x} y2="12.5" stroke={seeds ? "#A7B6BE" : shade(color, -0.45)} stroke-width="1.4" />)}
    </svg>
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
