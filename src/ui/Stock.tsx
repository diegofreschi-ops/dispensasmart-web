import type { ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";
import { statusOf, todayEpochDay } from "../lib/dates";
import { iconOf } from "../lib/foodIcons";
import { daysLeft, isDeleted, LOCATIONS, locationOf, type LocationKey, type Product } from "../lib/model";
import { repo, useStore } from "../lib/store";
import {
  checkLabel, corrections, foundOf, included, markFound, pendingOf, setCheck, startCheck, unmark, updateCheck, useStockCheck,
  type StockCheck,
} from "../lib/stockCheck";
import { BarcodeScanner } from "./BarcodeScanner";
import { back, Dialog, ProductAvatar, showSnack } from "./common";
import { CompactInner } from "./Home";
import { Icon } from "./Icon";

type Stage = "start" | "check" | "review";

/** Controllo giacenze: avvio, spunta dei trovati, eliminazione dei non trovati. */
export function Stock() {
  const { products, prefs } = useStore();
  const check = useStockCheck();
  const [stage, setStage] = useState<Stage>("start");
  const all = products ?? [];
  const lead = prefs.leadDays;
  const photo = prefs.listPhotos;

  if (!check || stage === "start") {
    return <Start all={all} check={check} onResume={() => setStage(check?.finished ? "review" : "check")}
      onStart={(loc) => { setCheck(startCheck(all, loc)); setStage("check"); }} />;
  }
  if (stage === "check" && !check.finished) {
    return <Check all={all} c={check} lead={lead} photo={photo} onFinish={() => {
      const fixes = corrections(check, all);
      fixes.forEach(({ p, qty }) => repo.upsert({ ...p, quantity: qty }));
      setCheck({ ...check, finished: true, adjusted: [...check.adjusted, ...fixes.map(({ p, qty }) => ({ name: p.name, from: p.quantity, to: qty }))] });
      setStage("review");
    }} />;
  }
  return <Review all={all} c={check} lead={lead} photo={photo} />;
}

function Head({ title, sub, children }: { title: string; sub: string; children?: ComponentChildren }) {
  return (
    <header class="header stock-head">
      <div class="row">
        <button class="icon-btn" onClick={back} aria-label="Indietro"><Icon name="back" /></button>
        <div class="grow">
          <h1>{title}</h1>
          <div class="date">{sub}</div>
        </div>
      </div>
      {children}
    </header>
  );
}

// ---------- 1. Avvio ----------

function Start({ all, check, onResume, onStart }: { all: Product[]; check: StockCheck | null; onResume: () => void; onStart: (l: LocationKey | null) => void }) {
  const active = all.filter((p) => !isDeleted(p));
  const [choice, setChoice] = useState<LocationKey | null>(null);
  const [replace, setReplace] = useState(false);
  const count = (l: LocationKey | null) => active.filter((p) => l === null || locationOf(p.location) === l).length;
  const options: [LocationKey | null, string, string][] = [[null, "🏠", "Tutto"], ...(Object.keys(LOCATIONS) as LocationKey[]).map((k) => [k, LOCATIONS[k].emoji, LOCATIONS[k].label] as [LocationKey, string, string])];
  return (
    <>
      <Head title="Controllo giacenze" sub="Cosa vuoi controllare?" />
      <div class="stock-body">
        {check && (() => {
          const total = included(check, all).length, pending = pendingOf(check, all).length;
          const when = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(check.startedAt));
          return (
            <div class="stock-resume">
              <b>📋 {check.finished ? "Controllo terminato" : "Controllo in corso"}: {checkLabel(check)}</b>
              <div class="small">{check.finished ? `${pending} non trovati` : `${total - pending} di ${total} trovati`} · iniziato il {when}</div>
              <div class="row" style={{ gap: 10, marginTop: 12 }}>
                <button class="btn outline sm grow" onClick={() => setCheck(null)}>Ricomincia</button>
                <button class="btn sm grow" onClick={onResume}>Riprendi</button>
              </div>
            </div>
          );
        })()}
        <div class="section-title" style={{ margin: "14px 4px 6px" }}>Nuovo controllo</div>
        {options.map(([k, emoji, label]) => (
          <button class={"stock-opt" + (choice === k ? " on" : "")} onClick={() => setChoice(k)} aria-pressed={choice === k}>
            <span class="e">{emoji}</span>
            <span class="grow"><b>{label}</b><span class="small muted">{count(k) === 1 ? "1 prodotto" : `${count(k)} prodotti`}</span></span>
            <span class="radio" />
          </button>
        ))}
        <div class="small muted" style={{ margin: "12px 4px" }}>ℹ️ Si lavora su una copia: l'elenco non cambia finché non elimini i prodotti non trovati.</div>
      </div>
      <div class="bottom-bar"><div>
        <button class="btn" disabled={count(choice) === 0} onClick={() => (check ? setReplace(true) : onStart(choice))}>☑ Inizia controllo</button>
      </div></div>
      {replace && (
        <Dialog onClose={() => setReplace(false)}>
          <h2>Iniziare un nuovo controllo?</h2>
          <div class="muted">Il controllo in corso ({check && checkLabel(check)}) verrà abbandonato. L'elenco dei prodotti non cambia.</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setReplace(false)}>Annulla</button>
            <button class="text-btn" onClick={() => { setReplace(false); onStart(choice); }}>Nuovo controllo</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

// ---------- riga scorrevole ----------

/** Riga compatta che si scorre in una sola direzione: onSwipe restituisce true se la riga esce. */
function SwipeRow({ p, lead, photo, dir, onSwipe, children }: {
  p: Product; lead: number; photo: boolean; dir: "right" | "left"; onSwipe: () => boolean; children?: ComponentChildren;
}) {
  const el = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; dx: number; drag: boolean } | null>(null);
  const [swiping, setSwiping] = useState(false);
  const days = daysLeft(p, todayEpochDay());
  const sign = dir === "right" ? 1 : -1;
  const onDown = (e: PointerEvent) => { start.current = { x: e.clientX, y: e.clientY, dx: 0, drag: false }; };
  const onMove = (e: PointerEvent) => {
    const s = start.current; if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.drag && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5 && Math.sign(dx) === sign) {
      s.drag = true; el.current!.classList.add("dragging"); setSwiping(true);
    }
    if (s.drag) { s.dx = sign > 0 ? Math.max(0, dx) : Math.min(0, dx); el.current!.style.transform = `translateX(${s.dx}px)`; }
  };
  const onUp = () => {
    const s = start.current; start.current = null; if (!s) return;
    const card = el.current!; card.classList.remove("dragging");
    if (s.drag && Math.abs(s.dx) > card.offsetWidth * 0.35 && onSwipe()) { card.style.transform = `translateX(${sign * 110}%)`; return; }
    card.style.transform = ""; setTimeout(() => setSwiping(false), 220);
  };
  return (
    <div class={"card-wrap compact stock-row" + (swiping ? " swiping" : "")}>
      <div class={"card-bg " + (dir === "right" ? "found-bg" : "")}>
        {swiping && (dir === "right" ? <><Icon name="check" /><b>Trovato</b></> : <Icon name="delete" />)}
      </div>
      <div ref={el} class={`card st-${statusOf(days, lead)}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <ProductAvatar icon={iconOf(p)} imageUrl={p.imageUrl} photo={photo} size={40} />
        <CompactInner p={p} days={days} />
        {children}
      </div>
    </div>
  );
}

// ---------- 2. Controllo ----------

function Check({ all, c, lead, photo, onFinish }: { all: Product[]; c: StockCheck; lead: number; photo: boolean; onFinish: () => void }) {
  const [query, setQuery] = useState("");
  const [scan, setScan] = useState(false);
  const [showFound, setShowFound] = useState(false);
  const [askQty, setAskQty] = useState<Product | null>(null);
  // filtro per posizione (solo nei controlli di "Tutto")
  const [loc, setLoc] = useState<LocationKey | null>(null);
  const inLoc = (p: Product) => loc === null || locationOf(p.location) === loc;
  const total = included(c, all).length;
  const pendingAll = pendingOf(c, all);
  const pendingLoc = pendingAll.filter(inLoc);
  const found = foundOf(c, all).filter(inLoc);
  const q = query.trim().toLowerCase();
  const pending = !q ? pendingLoc : pendingLoc.filter((p) => p.barcode === query.trim() || p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q));
  const today = todayEpochDay();
  return (
    <>
      <Head title={`Controllo · ${checkLabel(c)}`} sub={`${total - pendingAll.length} di ${total} trovati · ${pendingAll.length} da trovare`}>
        <div class="stock-prog"><i style={{ width: `${total ? ((total - pendingAll.length) / total) * 100 : 100}%` }} /></div>
        <div class="search-row">
          <label class="search">
            <Icon name="search" />
            <input type="search" placeholder="Cerca nella lista…" value={query} onInput={(e) => setQuery(e.currentTarget.value)} enterKeyHint="search" />
            {query && <button onClick={() => setQuery("")} aria-label="Cancella"><Icon name="close" /></button>}
          </label>
          <button class="search-scan" onClick={() => setScan(true)} aria-label="Cerca con il codice a barre"><Icon name="scan" /></button>
        </div>
      </Head>
      <div class="stock-list">
        <div class="small muted" style={{ margin: "10px 16px 2px" }}>👉 Scorri a destra il prodotto quando lo trovi</div>
        {c.location === null && <LocationFilter list={pendingAll} selected={loc} onSelect={setLoc} />}
        <div class="section-title">Da trovare ({pendingLoc.length})</div>
        {pendingAll.length === 0 ? <div class="stock-empty">🎉 Hai trovato tutti i prodotti!</div>
          : pendingLoc.length === 0 ? <div class="stock-empty muted">Nessun prodotto da trovare in {LOCATIONS[loc!].label}.</div>
          : pending.length === 0 && <div class="stock-empty muted">Nessun prodotto da trovare corrisponde alla ricerca.</div>}
        {pending.map((p) => (
          <SwipeRow key={p.id} p={p} lead={lead} photo={photo} dir="right"
            onSwipe={() => { if (p.quantity > 1) { setAskQty(p); return false; } updateCheck((x) => markFound(x, p.id, 1)); return true; }} />
        ))}
        {found.length > 0 && (
          <button class="stock-found" onClick={() => setShowFound(!showFound)} aria-expanded={showFound}>
            <Icon name={showFound ? "collapse" : "expand"} /><b class="grow">Trovati ({found.length})</b>
            <span class="small">{showFound ? "tocca per chiudere" : "tocca per vedere o annullare"}</span>
          </button>
        )}
        {showFound && found.map((p) => (
          <div class="stock-found-row" key={"f" + p.id}>
            <div class="card-wrap compact grow"><div class={`card st-${statusOf(daysLeft(p, today), lead)}`}>
              <ProductAvatar icon={iconOf(p)} imageUrl={p.imageUrl} photo={photo} size={40} />
              <CompactInner p={p} days={daysLeft(p, today)} />
            </div></div>
            <div class="stock-undo">
              <button class="icon-btn" onClick={() => updateCheck((x) => unmark(x, p.id))} aria-label={`Rimetti da trovare: ${p.name}`}><Icon name="undo" /></button>
              {p.quantity > 1 && <span class="tiny">{c.found[p.id]} di {p.quantity}</span>}
            </div>
          </div>
        ))}
      </div>
      <div class="bottom-bar"><div><button class="btn" onClick={onFinish}>Termina controllo</button></div></div>
      {askQty && <QuantityDialog p={askQty} onClose={() => setAskQty(null)} onFound={(n) => { updateCheck((x) => markFound(x, askQty.id, n)); setAskQty(null); }} />}
      {scan && (
        <BarcodeScanner title="Cerca nella lista" manualLabel="Scrivi nella ricerca"
          onClose={() => setScan(false)} onManual={() => setScan(false)}
          onResult={(code) => {
            setScan(false); setQuery(code); setLoc(null);
            // la lista mostra solo i prodotti con quel codice
            if (!pendingAll.some((p) => p.barcode === code))
              showSnack(found.some((p) => p.barcode === code) ? "Prodotto già trovato" : `Nessun prodotto da trovare con il codice ${code}`);
          }} />
      )}
    </>
  );
}

function QuantityDialog({ p, onClose, onFound }: { p: Product; onClose: () => void; onFound: (n: number) => void }) {
  const [n, setN] = useState(p.quantity);
  return (
    <Dialog onClose={onClose}>
      <h2>Quanti ne hai trovati?</h2>
      <div class="muted"><b>{p.name}</b> · in elenco ce ne sono {p.quantity}. Alla fine la quantità verrà aggiornata.</div>
      {p.quantity <= 12 ? (
        <div class="stock-nums">
          {Array.from({ length: p.quantity }, (_, i) => i + 1).map((i) => (
            <button class={i === n ? "on" : ""} aria-pressed={i === n} onClick={() => setN(i)}>{i}</button>
          ))}
        </div>
      ) : (
        <div class="row" style={{ justifyContent: "center", gap: 16, marginTop: 16 }}>
          <button class="btn outline sm" onClick={() => setN(Math.max(1, n - 1))} aria-label="Meno">−</button>
          <b style={{ fontSize: 28, minWidth: 60, textAlign: "center" }}>{n}</b>
          <button class="btn outline sm" onClick={() => setN(Math.min(p.quantity, n + 1))} aria-label="Più">+</button>
        </div>
      )}
      <div class="actions">
        <button class="text-btn" onClick={onClose}>Annulla</button>
        <button class="text-btn" style={{ fontWeight: 800 }} onClick={() => onFound(n)}>Trovato</button>
      </div>
    </Dialog>
  );
}

// ---------- 3. Non trovati ----------

function Review({ all, c, lead, photo }: { all: Product[]; c: StockCheck; lead: number; photo: boolean }) {
  const leftAll = pendingOf(c, all);
  const [loc, setLoc] = useState<LocationKey | null>(null);
  const left = leftAll.filter((p) => loc === null || locationOf(p.location) === loc);
  const where = loc ? ` in ${LOCATIONS[loc].label}` : "";
  const [confirmAll, setConfirmAll] = useState(false);
  const trash = (list: Product[]) => {
    list.forEach((p) => repo.trash(p));
    showSnack(list.length === 1 ? `"${list[0].name}" spostato negli eliminati` : `${list.length} prodotti spostati negli eliminati`,
      { label: "Annulla", run: () => list.forEach((p) => repo.upsert(p, false)) });
  };
  return (
    <>
      <Head title={`Non trovati (${leftAll.length})`} sub={`Controllo ${checkLabel(c)} · ${Object.keys(c.found).length} trovati`} />
      <div class="stock-list">
        {c.location === null && leftAll.length > 0 && <LocationFilter list={leftAll} selected={loc} onSelect={setLoc} />}
        <div class="small muted" style={{ margin: "12px 16px 6px" }}>
          {leftAll.length === 0 ? "🎉 Nessun prodotto rimasto: l'elenco è aggiornato."
            : left.length === 0 ? `Nessun prodotto rimasto${where}.`
            : "Questi prodotti sono nell'elenco ma non li hai trovati. Eliminali uno alla volta (cestino o scorri a sinistra) o tutti insieme."}
        </div>
        {left.map((p) => (
          <SwipeRow key={p.id} p={p} lead={lead} photo={photo} dir="left" onSwipe={() => { trash([p]); return true; }}>
            <button class="icon-btn stock-del" onClick={() => trash([p])} aria-label={`Elimina ${p.name}`}><Icon name="delete" /></button>
          </SwipeRow>
        ))}
        {c.adjusted.length > 0 && (
          <div class="stock-note">✏️ Quantità aggiornate: {c.adjusted.map((a) => `${a.name} da ${a.from} a ${a.to}`).join(", ")}</div>
        )}
      </div>
      <div class="bottom-bar"><div class="stock-actions">
        {left.length > 0 && (
          <button class="btn coral" onClick={() => setConfirmAll(true)}>
            <Icon name="delete" />{left.length === 1 ? `Elimina il prodotto rimasto${where}` : `Elimina tutti i ${left.length} rimasti${where}`}
          </button>
        )}
        <button class="btn outline" onClick={() => { setCheck(null); back(); }}>{leftAll.length === 0 ? "Chiudi il controllo" : "Tienili e chiudi il controllo"}</button>
        <div class="tiny muted" style={{ textAlign: "center" }}>Gli eliminati vanno nel Cestino e si possono recuperare.</div>
      </div></div>
      {confirmAll && (
        <Dialog onClose={() => setConfirmAll(false)}>
          <h2>{left.length === 1 ? `Eliminare il prodotto rimasto${where}?` : `Eliminare i ${left.length} prodotti rimasti${where}?`}</h2>
          <div class="muted">Verranno spostati negli eliminati: potrai recuperarli dal Cestino.</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setConfirmAll(false)}>Annulla</button>
            <button class="text-btn" style={{ color: "var(--coral)", fontWeight: 800 }} onClick={() => { setConfirmAll(false); trash(left); }}>Elimina</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

/** Filtro per posizione, con il numero di prodotti di ciascuna. */
function LocationFilter({ list, selected, onSelect }: { list: Product[]; selected: LocationKey | null; onSelect: (l: LocationKey | null) => void }) {
  return (
    <div class="chips" style={{ padding: "8px 12px 2px" }}>
      <button class={"chip" + (selected === null ? " on" : "")} aria-pressed={selected === null} onClick={() => onSelect(null)}>Tutte ({list.length})</button>
      {(Object.keys(LOCATIONS) as LocationKey[]).map((k) => (
        <button class={"chip" + (selected === k ? " on" : "")} aria-pressed={selected === k} onClick={() => onSelect(selected === k ? null : k)}>
          {LOCATIONS[k].emoji} {LOCATIONS[k].label} ({list.filter((p) => locationOf(p.location) === k).length})
        </button>
      ))}
    </div>
  );
}
