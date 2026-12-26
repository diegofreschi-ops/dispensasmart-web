import { useEffect, useRef, useState } from "preact/hooks";
import { daysLabel, epochDayOfMillis, formatLong, formatShort, statusOf, todayEpochDay } from "../lib/dates";
import { iconOf } from "../lib/foodIcons";
import { daysLeft, effectiveExpiry, isDeleted, isOpened, LOCATIONS, locationOf, type Product } from "../lib/model";
import { repo, UI_TEXT_SCALES, useStore } from "../lib/store";
import { back, Dialog, go, ProductAvatar, showSnack } from "./common";
import { Icon } from "./Icon";
import { OpenedProposal } from "./OpenedProposal";
import { FoundCard, NutriScore } from "./ProductSections";
import { lookup, webSearchUrl, type Lookup } from "../lib/off";

const KEY = "ds.viewList";
/** Prodotti visibili in elenco, nell'ordine mostrato: nel riepilogo si scorre tra questi. */
export function setViewList(ids: string[]) { sessionStorage.setItem(KEY, JSON.stringify(ids)); }
const viewList = (): string[] => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? "[]"); } catch { return []; } };

// dati del codice a barre recuperati dal web, una sola volta per codice
const webCache = new Map<string, Lookup | "loading">();

const day = (ms: number) => formatShort(epochDayOfMillis(ms));

/**
 * Riepilogo del prodotto in sola lettura. Scorrendo a destra o a sinistra si passa al prodotto
 * precedente o successivo dell'elenco; Modifica apre la pagina di modifica.
 */
export function View({ id }: { id: string }) {
  const { products, prefs } = useStore();
  const ids = viewList().includes(id) ? viewList() : [id];
  const byId = new Map((products ?? []).filter((p) => !isDeleted(p)).map((p) => [p.id, p]));
  const pages = ids.map((i) => byId.get(i)).filter((p): p is Product => !!p);
  const [curId, setCurId] = useState(id);
  const [overlay, setOverlay] = useState<"open" | "delete" | null>(null);
  const [, setTick] = useState(0);
  const idx = Math.max(0, pages.findIndex((p) => p.id === curId));
  const p = pages[idx];

  // il prodotto mostrato è stato eliminato: passa al successivo (o torna all'elenco)
  useEffect(() => {
    if (products === null) return;
    if (!pages.length) { back(); return; }
    if (!pages.some((x) => x.id === curId)) {
      const pos = ids.indexOf(curId);
      const next = ids.slice(pos + 1).concat(ids.slice(0, pos).reverse()).find((i) => byId.has(i));
      if (next) setCurId(next);
    }
  });
  useEffect(() => {
    const code = p?.barcode;
    if (!code || webCache.has(code)) return;
    webCache.set(code, "loading");
    lookup(code).then((r) => { webCache.set(code, r); setTick((t) => t + 1); });
  }, [p?.barcode]);
  useEffect(() => { history.replaceState(null, "", "#/view/" + encodeURIComponent(curId)); }, [curId]);

  // Scorrimento orizzontale con il dito: la pagina segue il dito, oltre un quarto cambia prodotto
  const el = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; on: boolean } | null>(null);
  const move = (dx: number, anim: boolean) => {
    const s = el.current!.style;
    s.transition = anim ? "transform .18s ease-out" : "none";
    s.transform = dx ? `translateX(${dx}px)` : "";
  };
  const goTo = (dir: 1 | -1) => {
    const target = pages[idx + dir];
    const w = el.current!.offsetWidth;
    if (!target) { move(0, true); return; }
    move(-dir * w, true);
    setTimeout(() => {
      setCurId(target.id);
      window.scrollTo(0, 0);
      move(dir * w * 0.35, false);
      requestAnimationFrame(() => requestAnimationFrame(() => move(0, true)));
    }, 170);
  };
  const onDown = (e: PointerEvent) => { drag.current = { x: e.clientX, y: e.clientY, dx: 0, on: false }; };
  const onMove = (e: PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.on && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) d.on = true;
    if (d.on) {
      // al primo o all'ultimo prodotto la pagina oppone resistenza
      const edge = (dx > 0 && idx === 0) || (dx < 0 && idx === pages.length - 1);
      d.dx = edge ? dx / 4 : dx;
      move(d.dx, false);
    }
  };
  const onUp = () => {
    const d = drag.current; drag.current = null;
    if (!d || !d.on) return;
    const w = el.current!.offsetWidth;
    if (d.dx < -w / 4) goTo(1);
    else if (d.dx > w / 4) goTo(-1);
    else move(0, true);
  };

  if (!p) return null;
  const uiScale = UI_TEXT_SCALES[prefs.uiLevel] ?? 1;
  const today = todayEpochDay();
  const days = daysLeft(p, today);
  const st = statusOf(days, prefs.leadDays);
  const l = LOCATIONS[locationOf(p.location)];
  const sub = [p.brand, p.packageSize].filter(Boolean).join(" · ");
  const opened = isOpened(p);

  return (
    <>
      <div class="topbar">
        <button class="icon-btn" onClick={back} aria-label="Indietro"><Icon name="back" /></button>
        <div class="grow">
          <h1>Prodotto</h1>
          {pages.length > 1 && <div class="small muted">{idx + 1} di {pages.length} · scorri per gli altri</div>}
        </div>
        <button class="icon-btn danger-icon" onClick={() => setOverlay("delete")} aria-label="Elimina"><Icon name="delete" /></button>
        <button class="icon-btn" onClick={() => go("#/edit/" + p.id)} aria-label="Modifica"><Icon name="edit" /></button>
      </div>

      <div class="view-swipe" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div ref={el} class="page view-page">
          <section class="section view-hero">
            <ProductAvatar icon={iconOf(p)} imageUrl={p.imageUrl} photo size={Math.round(104 * uiScale)} />
            <div class="view-name">{p.name}</div>
            {sub && <div class="muted bold small">{sub}</div>}
            <div class={"view-days st-" + st}>
              <div class="d">{daysLabel(days)}</div>
              <div>{formatLong(effectiveExpiry(p))}</div>
            </div>
          </section>

          {/* ordine: conservazione, dati del prodotto, scheda online, scadenza, "Segna come aperta", date */}
          <section class="section">
            <h2><Icon name="box" />Conservazione</h2>
            <Info label="Posizione" value={`${l.emoji} ${l.label}`} />
            <Info label="Quantità" value={String(p.quantity)} />
          </section>

          {(p.barcode || p.description || p.nutriscore || p.ingredients) && (
            <section class="section">
              <h2><Icon name="web" />Dati del prodotto</h2>
              {p.barcode && <Info label="Codice (EAN)" value={p.barcode} />}
              {p.description && <Block label="Descrizione" value={p.description} />}
              {p.nutriscore && <div class="view-row"><span class="muted">Nutri-Score</span><NutriScore grade={p.nutriscore} /></div>}
              {p.ingredients && <Block label="Ingredienti" value={p.ingredients} />}
            </section>
          )}

          {p.barcode && (() => {
            const w = webCache.get(p.barcode);
            const url = webSearchUrl(p.barcode, w && w !== "loading" && w.kind === "found" ? w.info.name : "");
            return (
              <section class="section">
                <h2><Icon name="web" />Dal codice a barre</h2>
                {(!w || w === "loading") && <div class="row"><div class="spinner" />Cerco i dati online…</div>}
                {w && w !== "loading" && w.kind === "found" && <FoundCard info={w.info} webUrl={url} />}
                {w && w !== "loading" && w.kind !== "found" && (
                  <div class="row">
                    <span class="grow muted">{w.kind === "error" ? `Dati online non disponibili: ${w.message}` : `Nessuna scheda online per il codice ${p.barcode}`}</span>
                    <a class="text-btn" href={url} target="_blank" rel="noopener">Cerca sul web</a>
                  </div>
                )}
              </section>
            );
          })()}


          <section class="section">
            <h2><Icon name="calendar" />Scadenza</h2>
            <Info label="Scadenza di etichetta" value={formatLong(p.expiryEpochDay)} />
            {opened ? (<>
              <Info label="📦 Confezione aperta il" value={day(p.openedAt)} purple />
              {p.openedExpiryEpochDay > 0 && <Info label="Scadenza a confezione aperta" value={formatLong(effectiveExpiry(p))} purple />}
            </>) : <Info label="Confezione" value="Chiusa" />}
          </section>

          {!opened && <button class="btn outline purple-btn" onClick={() => setOverlay("open")}>📦 Segna come aperta</button>}

          <div class="small muted view-dates">
            Inserito il {day(p.addedAt)}<br />
            Ultima modifica{p.updatedBy ? ` di ${p.updatedBy}` : ""} · {day(p.updatedAt)}
          </div>
        </div>
      </div>

      {pages.length > 1 && (
        <div class="bottom-bar"><div class="row view-nav">
          <button class="btn outline" disabled={idx === 0} onClick={() => goTo(-1)} aria-label="Prodotto precedente"><Icon name="back" />Precedente</button>
          <button class="btn outline" disabled={idx === pages.length - 1} onClick={() => goTo(1)} aria-label="Prodotto successivo">Successivo<Icon name="forward" /></button>
        </div></div>
      )}

      {overlay === "open" && (
        <OpenedProposal label={p.expiryEpochDay}
          onAccept={(d) => { repo.upsert({ ...p, openedAt: Date.now(), openedExpiryEpochDay: Math.min(d, p.expiryEpochDay) }); setOverlay(null); }}
          onLater={() => setOverlay(null)} />
      )}
      {overlay === "delete" && (
        <Dialog onClose={() => setOverlay(null)}>
          <h2>Eliminare il prodotto?</h2>
          <div class="muted">"{p.name}" verrà spostato negli eliminati: potrai ripristinarlo da lì.</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setOverlay(null)}>Annulla</button>
            <button class="text-btn" style={{ color: "var(--coral)" }} onClick={() => {
              setOverlay(null);
              repo.trash(p);
              showSnack(`"${p.name}" spostato negli eliminati`, { label: "Annulla", run: () => repo.upsert(p, false) });
            }}>Elimina</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function Info({ label, value, purple }: { label: string; value: string; purple?: boolean }) {
  return <div class="view-row"><span class="muted">{label}</span><b style={purple ? { color: "#7E57C2" } : undefined}>{value}</b></div>;
}
function Block({ label, value }: { label: string; value: string }) {
  return <div class="view-block"><div class="muted">{label}</div><div>{value}</div></div>;
}
