import { useEffect, useRef, useState } from "preact/hooks";
import { daysLabel, epochDayOfMillis, formatHeader, formatShort, statusOf, todayEpochDay } from "../lib/dates";
import { iconOf } from "../lib/foodIcons";
import { openIcs } from "../lib/ics";
import { shareCsv } from "../lib/csv";
import { daysLeft, effectiveExpiry, isDeleted, isOpened, LOCATIONS, locationOf, type LocationKey, type Product } from "../lib/model";
import { LIST_TEXT_LABELS, LIST_TEXT_SCALES, UI_TEXT_LABELS, repo, setPrefs, useStore, type SyncState } from "../lib/store";
import { BarcodeScanner } from "./BarcodeScanner";
import { Dialog, go, ProductAvatar, Sheet, showSnack } from "./common";
import { Icon, type IconName } from "./Icon";
import { setViewList } from "./View";

type Sort = "expiry" | "name" | "added";
type Status = "all" | "expiring" | "expired";
const collator = new Intl.Collator("it", { sensitivity: "base" });

export function Home() {
  const { products, prefs, sync } = useStore();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>(() => (localStorage.getItem("ds.sort") as Sort) ?? "expiry");
  const [status, setStatus] = useState<Status>("all");
  const [loc, setLoc] = useState<LocationKey | null>(null);
  const [openedOnly, setOpenedOnly] = useState(false);
  const [sheet, setSheet] = useState<"add" | "sort" | "settings" | null>(null);
  const [scanning, setScanning] = useState(false);
  // dall'inserimento guidato, "Indietro" sulla prima pagina riapre la scansione del codice
  const [guidedScan, setGuidedScan] = useState(() => location.hash.includes("guidedscan=1"));
  useEffect(() => { if (location.hash.includes("guidedscan=1")) history.replaceState(null, "", "#/"); }, []);
  const [searchScan, setSearchScan] = useState(false);
  const today = todayEpochDay();
  const lead = prefs.leadDays;
  const all = (products ?? []).filter((p) => !isDeleted(p));
  const trashCount = (products ?? []).length - all.length;

  const q = query.trim().toLowerCase();
  const visible = all
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q) || p.barcode.includes(q))
    .filter((p) => !loc || locationOf(p.location) === loc)
    .filter((p) => !openedOnly || isOpened(p))
    .filter((p) => { const d = daysLeft(p, today); return status === "all" || (status === "expired" ? d < 0 : d >= 0 && d <= lead); })
    .sort(sort === "expiry"
      ? (a, b) => effectiveExpiry(a) - effectiveExpiry(b) || collator.compare(a.name, b.name)
      : sort === "added"
        ? (a, b) => b.addedAt - a.addedAt || collator.compare(a.name, b.name)
        : (a, b) => collator.compare(a.name, b.name) || effectiveExpiry(a) - effectiveExpiry(b));

  const groups: [string | null, Product[]][] = sort === "expiry"
    ? [
        ["⚠️  Scaduti", visible.filter((p) => daysLeft(p, today) < 0)],
        [`⏰  In scadenza (entro ${lead} ${lead === 1 ? "giorno" : "giorni"})`, visible.filter((p) => { const d = daysLeft(p, today); return d >= 0 && d <= lead; })],
        ["📅  Entro due settimane", visible.filter((p) => { const d = daysLeft(p, today); return d > lead && d <= 14; })],
        ["🌿  Più avanti", visible.filter((p) => daysLeft(p, today) > Math.max(14, lead))],
      ]
    : sort === "added"
      ? (() => {
          const ago = (p: Product) => today - epochDayOfMillis(p.addedAt);
          return [
            ["🆕  Oggi", visible.filter((p) => ago(p) <= 0)],
            ["🕐  Ieri", visible.filter((p) => ago(p) === 1)],
            ["📆  Ultimi 7 giorni", visible.filter((p) => { const d = ago(p); return d >= 2 && d <= 7; })],
            ["🗓️  Ultimi 30 giorni", visible.filter((p) => { const d = ago(p); return d >= 8 && d <= 30; })],
            ["📦  Più di un mese fa", visible.filter((p) => ago(p) > 30)],
          ] as [string | null, Product[]][];
        })()
      : [[null, visible]];
  // ordine dei prodotti come appaiono: nel riepilogo si scorre da uno all'altro
  const shownIds = groups.flatMap(([, l]) => l).map((p) => p.id);

  const expired = all.filter((p) => daysLeft(p, today) < 0).length;
  const expiring = all.filter((p) => { const d = daysLeft(p, today); return d >= 0 && d <= lead; }).length;

  // in sola lettura l'eliminazione con lo scorrimento chiede conferma
  const [confirmDel, setConfirmDel] = useState<Product | null>(null);
  const remove = (p: Product) => {
    repo.trash(p);
    showSnack(`"${p.name}" spostato negli eliminati`, { label: "Annulla", run: () => repo.upsert(p, false) });
  };

  return (
    <>
      <header class="header">
        <div class="row">
          <div class="grow">
            <div class="date">{formatHeader()}</div>
            <h1>La mia dispensa</h1>
          </div>
          <button class="icon-btn" onClick={() => setSheet("sort")} aria-label="Ordina"><Icon name="sort" /></button>
          {/* controllo giacenze: copia provvisoria dell'elenco da spuntare */}
          <button class="icon-btn" onClick={() => go("#/stock")} aria-label="Controllo giacenze"><Icon name="checklist" /></button>
          {/* cosa fa il tocco su un prodotto: riepilogo in sola lettura o modifica */}
          <button class="icon-btn" aria-label={prefs.tapReadOnly ? "Al tocco: sola lettura" : "Al tocco: modifica"} onClick={() => {
            const ro = !prefs.tapReadOnly;
            setPrefs({ tapReadOnly: ro });
            showSnack(ro ? "Al tocco: riepilogo in sola lettura" : "Al tocco: modifica del prodotto");
          }}><Icon name={prefs.tapReadOnly ? "eye" : "edit"} /></button>
          <button class="icon-btn" onClick={() => go("#/share")} aria-label="Condivisione"><Icon name={prefs.household ? "group" : "groupAdd"} /></button>
          <button class="icon-btn" onClick={() => setSheet("settings")} aria-label="Impostazioni"><Icon name="settings" /></button>
        </div>
        {prefs.household && <SyncChip sync={sync} />}
        <div class="search-row">
          <label class="search">
            <Icon name="search" />
            <input type="search" placeholder="Cerca un prodotto…" value={query} onInput={(e) => setQuery(e.currentTarget.value)} enterKeyHint="search" />
            {query && <button onClick={() => setQuery("")} aria-label="Cancella"><Icon name="close" /></button>}
          </label>
          <button class="search-scan" onClick={() => setSearchScan(true)} aria-label="Cerca con il codice a barre"><Icon name="scan" /></button>
        </div>
        <div class="stats">
          <Stat icon="box" value={all.length} label="Prodotti" color="#fff" onClick={() => setStatus("all")} />
          <Stat icon="timer" value={expiring} label="In scadenza" color="#FFD29A" on={status === "expiring"} onClick={() => setStatus(status === "expiring" ? "all" : "expiring")} />
          <Stat icon="warning" value={expired} label="Scaduti" color="#FFB3B0" on={status === "expired"} onClick={() => setStatus(status === "expired" ? "all" : "expired")} />
        </div>
      </header>

      <InstallHint />

      <div class="chips">
        <button class={`chip ${openedOnly ? "on purple" : ""}`} onClick={() => setOpenedOnly(!openedOnly)}>📦  Confezione aperta</button>
        <div class="chip-sep" />
        {(Object.keys(LOCATIONS) as LocationKey[]).map((k) => (
          <button class={`chip ${loc === k ? "on" : ""}`} onClick={() => setLoc(loc === k ? null : k)}>{LOCATIONS[k].emoji}  {LOCATIONS[k].label}</button>
        ))}
        <div class="chip-sep" />
        <button class="chip" onClick={() => go("#/trash")}>🗑️  Eliminati{trashCount > 0 ? ` (${trashCount})` : ""}</button>
      </div>

      {products !== null && visible.length === 0 && (
        <div class="empty">
          <div class="bubble">{all.length === 0 ? "🧺" : "🔍"}</div>
          <h2>{all.length === 0 ? "La dispensa è vuota" : "Nessun prodotto trovato"}</h2>
          <div class="muted">{all.length === 0 ? "Scansiona il codice a barre di un prodotto o aggiungilo a mano per tenere d'occhio le scadenze." : "Prova a cambiare la ricerca o i filtri."}</div>
          {all.length === 0 && (
            <div class="row" style={{ justifyContent: "center", marginTop: 20 }}>
              <button class="btn outline sm" onClick={() => go("#/new")}><Icon name="edit" />A mano</button>
              <button class="btn sm" onClick={() => setScanning(true)}><Icon name="scan" />Scansiona</button>
            </div>
          )}
        </div>
      )}
      {products === null && <div class="empty muted"><div class="spinner" style={{ margin: "0 auto 12px" }} />Caricamento…</div>}

      <div style={{ paddingBottom: 110 }}>
        {groups.map(([title, list]) => list.length > 0 && (
          <>
            {title && <div class="section-title">{title}</div>}
            {list.map((p) => <ProductCard key={p.id} p={p} lead={lead} today={today} photo={prefs.listPhotos} compact={prefs.compactList} textScale={LIST_TEXT_SCALES[prefs.textSize] ?? 1} askFirst={prefs.tapReadOnly} onDelete={() => (prefs.tapReadOnly ? setConfirmDel(p) : remove(p))}
              onOpen={() => { if (prefs.tapReadOnly) { setViewList(shownIds); go("#/view/" + p.id); } else go("#/edit/" + p.id); }} />)}
          </>
        ))}
        {trashCount > 0 && (
          <button class="text-btn trash-link" onClick={() => go("#/trash")}><Icon name="delete" size={20} />Eliminati ({trashCount})</button>
        )}
      </div>

      <button class="fab" onClick={() => setSheet("add")}><Icon name="add" />Aggiungi</button>

      {sheet === "add" && (
        <Sheet onClose={() => setSheet(null)}>
          <h2>Aggiungi un prodotto</h2>
          <button class="option" style={{ background: "#1F9D6B1a" }} onClick={() => { setSheet(null); setScanning(true); }}>
            <div class="disc" style={{ background: "var(--green)" }}><Icon name="scan" size={28} /></div>
            <div><div class="bold">Scansiona codice a barre</div><div class="small muted">Riconosco il prodotto e cerco la descrizione online</div></div>
          </button>
          <button class="option" style={{ background: "#7E57C21a" }} onClick={() => { setSheet(null); setGuidedScan(true); }}>
            <div class="disc" style={{ background: "#7E57C2" }}><Icon name="sparkle" size={26} /></div>
            <div><div class="bold">Inserimento guidato</div><div class="small muted">Codice a barre, poi posizione e data di scadenza, un passo alla volta</div></div>
          </button>
          <button class="option" style={{ background: "#FF8A3D1a" }} onClick={() => { setSheet(null); go("#/new"); }}>
            <div class="disc" style={{ background: "var(--orange)" }}><Icon name="edit" size={26} /></div>
            <div><div class="bold">Inserisci a mano</div><div class="small muted">Scrivi il nome del prodotto e la scadenza</div></div>
          </button>
        </Sheet>
      )}
      {sheet === "sort" && (
        <Sheet onClose={() => setSheet(null)}>
          <h2>Ordina per</h2>
          {([["expiry", "Data di scadenza"], ["name", "Nome"], ["added", "Data di inserimento (più recenti)"]] as const).map(([k, l]) => (
            <button class="option" style={{ background: sort === k ? "var(--mint)" : "var(--surface-var)", marginBottom: 8, padding: 14 }}
              onClick={() => { setSort(k); localStorage.setItem("ds.sort", k); setSheet(null); }}>
              <div class="grow bold">{l}</div>{sort === k && <Icon name="check" />}
            </button>
          ))}
        </Sheet>
      )}
      {sheet === "settings" && <Settings lead={lead} photos={prefs.listPhotos} compact={prefs.compactList} listText={prefs.textSize} uiText={prefs.uiLevel} products={all} onClose={() => setSheet(null)} />}
      {searchScan && (
        <BarcodeScanner title="Cerca con il codice" manualLabel="Scrivi nella ricerca"
          onClose={() => setSearchScan(false)}
          onManual={() => setSearchScan(false)}
          onResult={(code) => {
            setSearchScan(false);
            // il codice va nella ricerca, filtri azzerati perché il prodotto sia visibile
            setQuery(code); setStatus("all"); setLoc(null); setOpenedOnly(false);
            if (!all.some((p) => p.barcode === code))
              showSnack(`Nessun prodotto con il codice ${code}`, { label: "Aggiungi", run: () => { setQuery(""); go("#/guided?barcode=" + encodeURIComponent(code) + "&from=search"); } });
          }}
        />
      )}
      {confirmDel && (
        <Dialog onClose={() => setConfirmDel(null)}>
          <h2>Eliminare il prodotto?</h2>
          <div class="muted">"{confirmDel.name}" verrà spostato negli eliminati: potrai ripristinarlo da lì.</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setConfirmDel(null)}>Annulla</button>
            <button class="text-btn" style={{ color: "var(--coral)" }} onClick={() => { const p = confirmDel; setConfirmDel(null); remove(p); }}>Elimina</button>
          </div>
        </Dialog>
      )}
      {guidedScan && (
        <BarcodeScanner
          title="Inserimento guidato"
          onClose={() => setGuidedScan(false)}
          manualLabel="Senza codice: inserisci i dati"
          onManual={() => { setGuidedScan(false); go("#/guided"); }}
          onResult={(code) => { setGuidedScan(false); go("#/guided?barcode=" + encodeURIComponent(code)); }}
        />
      )}
      {scanning && (
        <BarcodeScanner
          onClose={() => setScanning(false)}
          onManual={() => { setScanning(false); go("#/new"); }}
          onResult={(code) => { setScanning(false); go("#/new?barcode=" + encodeURIComponent(code)); }}
        />
      )}
    </>
  );
}

function Stat({ icon, value, label, color, on = false, onClick }: { icon: IconName; value: number; label: string; color: string; on?: boolean; onClick: () => void }) {
  return (
    <button class={"stat" + (on ? " on" : "")} aria-pressed={on} onClick={onClick}>
      <span style={{ color }}><Icon name={icon} size={20} /></span>
      <b>{value}</b><span>{label}</span>
    </button>
  );
}

function SyncChip({ sync }: { sync: SyncState }) {
  const [icon, text]: [IconName, string] = typeof sync === "object" ? ["warning", sync.error]
    : sync === "synced" ? ["cloudDone", "Dispensa condivisa · aggiornata"]
    : sync === "pending" ? ["cloudUp", "Dispensa condivisa · invio modifiche…"]
    : sync === "offline" ? ["cloudOff", "Dispensa condivisa · offline"] : ["group", "Dispensa condivisa"];
  return <button class="sync-chip" onClick={() => go("#/share")}><Icon name={icon} />{text}</button>;
}

/** Stile compatto: una riga per prodotto (usata anche dal controllo giacenze). */
export function CompactInner({ p, days }: { p: Product; days: number }) {
  const l = LOCATIONS[locationOf(p.location)];
  return (
    <>
      <div class="grow" style={{ minWidth: 0 }}>
        <div class="name ellipsis">{p.name}</div>
        {/* 1. nome  2. posizione · marca  3. aperta, con la scadenza di etichetta (solo se aperta) */}
        <div class="tiny muted ellipsis">{[`${l.emoji} ${l.label}`, p.brand].filter(Boolean).join(" · ")}</div>
        {isOpened(p) && <div class="tiny ellipsis opened-inline">📦 Aperta · etichetta {formatShort(p.expiryEpochDay)}</div>}
      </div>
      {/* quantità in evidenza, attaccata ai giorni residui (solo se più di una) */}
      {p.quantity > 1 && <span class="compact-qty" aria-label={`Quantità ${p.quantity}`}><small>×</small>{p.quantity}</span>}
      <div class="compact-days">
        <span class="pill-st">{compactDays(days)}</span>
        <span class="tiny muted">{formatShort(effectiveExpiry(p))}</span>
      </div>
    </>
  );
}

function ProductCard({ p, lead, today, photo, compact, textScale = 1, askFirst = false, onDelete, onOpen }: { p: Product; lead: number; today: number; photo: boolean; compact: boolean; textScale?: number; askFirst?: boolean; onDelete: () => void; onOpen: () => void }) {
  const days = daysLeft(p, today);
  const st = statusOf(days, lead);
  const l = LOCATIONS[locationOf(p.location)];
  const sub = [p.brand, p.packageSize].filter(Boolean).join(" · ");
  // Scorri la scheda verso sinistra per eliminare
  const el = useRef<HTMLButtonElement>(null);
  const start = useRef<{ x: number; y: number; dx: number; drag: boolean } | null>(null);
  const dragged = useRef(false);
  const onDown = (e: PointerEvent) => { start.current = { x: e.clientX, y: e.clientY, dx: 0, drag: false }; };
  const onMove = (e: PointerEvent) => {
    const s = start.current; if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.drag && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      s.drag = true; el.current!.classList.add("dragging"); el.current!.parentElement!.classList.add("swiping");
    }
    if (s.drag) { s.dx = Math.min(0, dx); el.current!.style.transform = `translateX(${s.dx}px)`; }
  };
  const onUp = () => {
    const s = start.current; start.current = null; if (!s) return;
    if (s.drag) { dragged.current = true; setTimeout(() => { dragged.current = false; }, 300); }
    const card = el.current!; card.classList.remove("dragging");
    if (s.drag && -s.dx > card.offsetWidth * 0.35 && !askFirst) { card.style.transform = "translateX(-110%)"; setTimeout(onDelete, 180); }
    else if (s.drag && -s.dx > card.offsetWidth * 0.35) {
      // con la conferma la scheda torna al suo posto e si apre la domanda
      card.style.transform = ""; setTimeout(() => card.parentElement?.classList.remove("swiping"), 220); onDelete();
    }
    else { card.style.transform = ""; setTimeout(() => card.parentElement?.classList.remove("swiping"), 220); }
  };
  return (
    <div class={"card-wrap" + (compact ? " compact" : "")} style={{ "--ts": textScale }}>
      <div class="card-bg"><Icon name="delete" /></div>
      <button ref={el} class={`card st-${st}` + (compact && isOpened(p) ? " opened3" : "")} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onClick={(e) => { if (el.current!.style.transform || dragged.current) { e.preventDefault(); return; } onOpen(); }}>
        <ProductAvatar icon={iconOf(p)} imageUrl={p.imageUrl} photo={photo} size={compact ? 40 : 60} />
        {compact ? <CompactInner p={p} days={days} /> : (<>
        <div class="grow">
          <div class="name ellipsis">{p.name}</div>
          {sub && <div class="small muted ellipsis">{sub}</div>}
          <div style={{ marginTop: 6 }}>
            <span class="pill">{l.emoji} {l.label}</span>
          </div>
          {isOpened(p) && <div class="opened-tag">📦 Aperta · etichetta {formatShort(p.expiryEpochDay)}</div>}
          {p.addedAt > 0 && <div class="added-on">Inserito il {formatShort(epochDayOfMillis(p.addedAt))}</div>}
        </div>
        {/* quantità nel quadratino, accanto ai giorni residui (solo se più di una) */}
        {p.quantity > 1 && <span class="compact-qty card-qty" aria-label={`Quantità ${p.quantity}`}><small>×</small>{p.quantity}</span>}
        {/* giorni nel riquadro e, sotto, la data di scadenza */}
        <div class="badge-col">
          <div class="badge">
            {days < 0 ? <><b style={-days > 99 ? { fontSize: "calc(18px * var(--ts, 1))" } : undefined}>−{-days > 999 ? "999+" : -days}</b>{days === -1 ? "giorno fa" : "giorni fa"}</>
              : days === 0 ? <><b style={{ fontSize: "calc(17px * var(--ts, 1))" }}>OGGI</b>scade</>
              : <><b>{days > 999 ? "999+" : days}</b>{days === 1 ? "giorno" : "giorni"}</>}
          </div>
          <div class="badge-date">{formatShort(effectiveExpiry(p))}</div>
        </div>
        </>)}
      </button>
    </div>
  );
}

/** Giorni residui in forma breve, per l'elenco compatto. */
const compactDays = (d: number) =>
  d < -1 ? `Scaduto da ${-d} g` : d === -1 ? "Scaduto ieri" : d === 0 ? "Oggi" : d === 1 ? "Domani" : d > 999 ? "999+ g" : `${d} giorni`;

function Settings({ lead, photos, compact, listText, uiText, products, onClose }: { lead: number; photos: boolean; compact: boolean; listText: number; uiText: number; products: Product[]; onClose: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet onClose={onClose}>
      <h2>Impostazioni</h2>
      <div class="bold small">Stile elenco</div>
      <div class="segmented" style={{ marginTop: 8 }}>
        <button class={!compact ? "on" : ""} onClick={() => setPrefs({ compactList: false })}>Schede</button>
        <button class={compact ? "on" : ""} onClick={() => setPrefs({ compactList: true })}>Compatto</button>
      </div>
      <div class="small muted" style={{ margin: "8px 0 16px 4px" }}>
        {compact ? "Una riga per prodotto: ne vedi di più in una schermata." : "Schede ampie con tutti i dettagli."}
      </div>
      <div class="bold small">Testo elenco</div>
      <div class="segmented text-size" style={{ marginTop: 8 }}>
        {LIST_TEXT_LABELS.map((l, i) => (
          <button class={listText === i ? "on" : ""} aria-label={`Testo ${l.toLowerCase()}`} aria-pressed={listText === i}
            onClick={() => setPrefs({ textSize: i })}><span style={{ fontSize: 11 + 3 * i }}>A</span></button>
        ))}
      </div>
      <div class="small muted" style={{ margin: "8px 0 16px 4px" }}>Dimensione dei testi nell'elenco dei prodotti: {LIST_TEXT_LABELS[listText]?.toLowerCase()}.</div>
      <div class="bold small">Testo interfaccia</div>
      <div class="segmented text-size" style={{ marginTop: 8 }}>
        {UI_TEXT_LABELS.map((l, i) => (
          <button class={uiText === i ? "on" : ""} aria-label={`Interfaccia ${l.toLowerCase()}`} aria-pressed={uiText === i}
            onClick={() => setPrefs({ uiLevel: i })}><span style={{ fontSize: 11 + 3 * i }}>A</span></button>
        ))}
      </div>
      <div class="small muted" style={{ margin: "8px 0 16px 4px" }}>Dimensione dei testi nel resto dell'app (intestazione, riepilogo, modifica, finestre): {UI_TEXT_LABELS[uiText]?.toLowerCase()}.</div>
      <div class="bold small">Icona elenco</div>
      <div class="segmented" style={{ marginTop: 8 }}>
        <button class={!photos ? "on" : ""} onClick={() => setPrefs({ listPhotos: false })}>🍎 Icona</button>
        <button class={photos ? "on" : ""} onClick={() => setPrefs({ listPhotos: true })}>📷 Foto</button>
      </div>
      <div class="small muted" style={{ margin: "8px 0 0 4px" }}>
        {photos ? "Nell'elenco la foto scaricata da internet; se non c'è, l'icona del prodotto." : "Nell'elenco l'icona del tipo di prodotto."}
      </div>
      <h3 class="settings-h"><Icon name="bell" size={20} />Avvisi di scadenza</h3>
      <div class="bold small">Considera "in scadenza" i prodotti che scadono entro:</div>
      <div class="row" style={{ marginTop: 10, gap: 8 }}>
        {[1, 2, 3, 5, 7].map((d) => <button class={"chip" + (lead === d ? " on" : "")} onClick={() => setPrefs({ leadDays: d })}>{d}</button>)}
        <span class="muted small">giorni</span>
      </div>
      <div class="info-box" style={{ background: "var(--surface-var)", marginTop: 18, alignItems: "flex-start" }}>
        <span style={{ color: "var(--green)" }}><Icon name="bell" /></span>
        <div class="small">
          Su iPhone le web app non possono inviare notifiche programmate. Puoi però aggiungere le scadenze al
          <b> Calendario</b>: riceverai un avviso alle 9:00, {lead} {lead === 1 ? "giorno" : "giorni"} prima di ogni scadenza.
        </div>
      </div>
      <button class="btn" style={{ marginTop: 14 }} disabled={products.length === 0} onClick={() => setConfirm(true)}>
        <Icon name="calendar" />Aggiungi le scadenze al Calendario
      </button>
      {confirm && (
        <Dialog onClose={() => setConfirm(false)}>
          <h2>Aggiungere {products.length} scadenze al Calendario?</h2>
          <div class="muted">Si aprirà il Calendario: tocca "Aggiungi tutti". Se lo rifai più avanti, gli eventi già presenti vengono aggiornati.</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setConfirm(false)}>Annulla</button>
            <button class="text-btn" onClick={() => { setConfirm(false); openIcs(products, lead); }}>Continua</button>
          </div>
        </Dialog>
      )}
      <div style={{ borderTop: "1px solid var(--outline)", margin: "18px 0 14px" }} />
      <div class="bold small">Esporta</div>
      <button class="btn outline" style={{ marginTop: 8 }} disabled={products.length === 0}
        onClick={async () => { if ((await shareCsv(products)) === "downloaded") showSnack("File CSV scaricato"); }}>
        📄 Esporta elenco in CSV
      </button>
      <div class="small muted" style={{ margin: "8px 0 4px 4px" }}>Tutti i prodotti in dispensa in un file per Excel o Fogli Google, da condividere o salvare.</div>
    </Sheet>
  );
}

function InstallHint() {
  const [hidden, setHidden] = useState(() => localStorage.getItem("ds.installHint") === "no");
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone || matchMedia("(display-mode: standalone)").matches;
  if (hidden || !ios || standalone) return null;
  return (
    <div class="install">
      <div style={{ fontSize: "calc(30px * var(--ts, 1))" }}>📲</div>
      <div class="grow small">
        <b>Installa l'app sull'iPhone</b><br />
        Tocca <span style={{ color: "var(--sky)" }}><Icon name="iosShare" size={16} /></span> <b>Condividi</b> e poi <b>Aggiungi alla schermata Home</b>.
      </div>
      <button class="icon-btn" style={{ color: "var(--muted)" }} onClick={() => { localStorage.setItem("ds.installHint", "no"); setHidden(true); }} aria-label="Chiudi"><Icon name="close" /></button>
    </div>
  );
}
