import { useEffect, useRef, useState } from "preact/hooks";
import { addDays, addMonths, daysLabel, epochDayOfMillis, formatLong, formatShort, fromIso, statusOf, toIso, todayEpochDay } from "../lib/dates";
import { findIcon, iconSuggestions, suggestIcon, type FoodIcon } from "../lib/foodIcons";
import { openIcs } from "../lib/ics";
import { emptyProduct, isOpened, LOCATIONS, locationOf, type LocationKey, type Product } from "../lib/model";
import { lookup, webSearchUrl, type ProductInfo } from "../lib/off";
import { getState, repo, useStore } from "../lib/store";
import { BarcodeScanner } from "./BarcodeScanner";
import { back, Dialog, FoodIconTile, IconPicker } from "./common";
import { OpenedProposal } from "./OpenedProposal";
import { DateScanner } from "./DateScanner";
import { Icon } from "./Icon";

type LookupState =
  | { kind: "idle" } | { kind: "loading" } | { kind: "found"; info: ProductInfo; fromHistory: boolean }
  | { kind: "notfound" } | { kind: "error"; message: string };

const toInfo = (p: Product): ProductInfo => ({
  barcode: p.barcode, name: p.name, brand: p.brand, description: p.description, ingredients: p.ingredients,
  nutriscore: p.nutriscore, packageSize: p.packageSize, imageUrl: p.imageUrl,
});

export function Edit({ id, initialBarcode }: { id?: string; initialBarcode?: string }) {
  const { products, prefs } = useStore();
  const editing = !!id;
  const [form, setForm] = useState<Product>(() => emptyProduct());
  const [expirySet, setExpirySet] = useState(false);
  const [iconManual, setIconManual] = useState(false);
  const [loaded, setLoaded] = useState(!editing);
  const [lk, setLk] = useState<LookupState>({ kind: "idle" });
  const [errors, setErrors] = useState(false);
  const [overlay, setOverlay] = useState<"barcode" | "date" | "icon" | "delete" | "opened" | null>(null);
  const [showIngr, setShowIngr] = useState(false);
  const lookupSeq = useRef(0);
  const lead = prefs.leadDays;
  const update = (patch: Partial<Product>) => setForm((f) => ({ ...f, ...patch }));
  const suggested: FoodIcon = suggestIcon(form.name, form.description);

  // Caricamento del prodotto da modificare
  useEffect(() => {
    if (!editing || loaded || products === null) return;
    const p = repo.get(id!);
    if (!p) { back(); return; }
    const auto = suggestIcon(p.name, p.description).emoji;
    setForm({ ...p, icon: p.icon || auto });
    setIconManual(!!p.icon && p.icon !== auto); // icona salvata diversa da quella suggerita = scelta a mano
    setExpirySet(true);
    if (p.description || p.imageUrl) setLk({ kind: "found", info: toInfo(p), fromHistory: true });
    setLoaded(true);
  }, [products]);

  useEffect(() => { if (initialBarcode) { update({ barcode: initialBarcode }); search(initialBarcode); } }, []);

  const suggestNow = (name = form.name, desc = form.description) => {
    if (iconManual || !name.trim()) return;
    update({ icon: suggestIcon(name, desc).emoji });
  };

  async function search(code = form.barcode) {
    code = code.trim();
    if (!code) return;
    const seq = ++lookupSeq.current;
    setLk({ kind: "loading" });
    const known = await repo.findByBarcode(code);
    if (seq !== lookupSeq.current) return;
    if (known && known.id !== form.id) {
      applyInfo(toInfo(known), true, known.location);
      setLk({ kind: "found", info: toInfo(known), fromHistory: true });
      return;
    }
    const r = await lookup(code);
    if (seq !== lookupSeq.current) return;
    if (r.kind === "found") { applyInfo(r.info, !editing); setLk({ kind: "found", info: r.info, fromHistory: false }); }
    else setLk(r);
  }

  function applyInfo(i: ProductInfo, overwrite: boolean, location?: string) {
    setForm((f) => {
      const pick = (cur: string, v: string) => (v && (overwrite || !cur) ? v : cur);
      const next = {
        ...f, name: pick(f.name, i.name), brand: pick(f.brand, i.brand), description: pick(f.description, i.description),
        ingredients: pick(f.ingredients, i.ingredients), nutriscore: pick(f.nutriscore, i.nutriscore),
        packageSize: pick(f.packageSize, i.packageSize), imageUrl: pick(f.imageUrl, i.imageUrl),
        ...(location ? { location } : {}),
      };
      if (!iconManual && next.name) next.icon = suggestIcon(next.name, next.description).emoji;
      return next;
    });
  }

  function save() {
    if (!form.name.trim() || !expirySet) { setErrors(true); return; }
    const p: Product = {
      ...form, name: form.name.trim(), brand: form.brand.trim(), barcode: form.barcode.trim(),
      description: form.description.trim(), packageSize: form.packageSize.trim(),
      icon: iconManual ? form.icon : suggestIcon(form.name, form.description).emoji,
    };
    repo.upsert(p);
    back();
  }

  const days = expirySet ? form.expiryEpochDay - todayEpochDay() : null;
  const st = days !== null ? statusOf(days, lead) : null;
  const shown = form.icon ? findIcon(form.icon) : suggested;
  const lastEdit = editing && form.updatedBy ? form : null;

  if (!loaded) return <div class="empty muted"><div class="spinner" style={{ margin: "0 auto" }} /></div>;

  return (
    <>
      <div class="topbar">
        <button class="icon-btn" onClick={back} aria-label="Indietro"><Icon name="back" /></button>
        <h1>{editing ? "Modifica prodotto" : "Nuovo prodotto"}</h1>
        {editing && <button class="icon-btn" style={{ color: "var(--coral)" }} onClick={() => setOverlay("delete")} aria-label="Elimina"><Icon name="delete" /></button>}
      </div>

      <div class="page">
        {lastEdit && (
          <div class="tiny muted" style={{ marginLeft: 8 }}>
            Ultima modifica di {lastEdit.updatedBy} · {formatShort(Math.floor((lastEdit.updatedAt - new Date().getTimezoneOffset() * 60000) / 86400000))}
          </div>
        )}

        <section class="section">
          <h2><Icon name="scan" />Codice a barre</h2>
          <div class="row">
            <label class="field grow">
              <input inputMode="numeric" placeholder="Codice (EAN)" value={form.barcode}
                onInput={(e) => update({ barcode: e.currentTarget.value.replace(/[^0-9A-Za-z]/g, "") })}
                onKeyDown={(e) => { if (e.key === "Enter") { (e.target as HTMLInputElement).blur(); search(); } }} enterKeyHint="search" />
            </label>
            {form.barcode && <button class="icon-btn" onClick={() => search()} aria-label="Cerca"><Icon name="search" /></button>}
            <button class="btn orange-tonal" style={{ width: 56, height: 52, padding: 0 }} onClick={() => setOverlay("barcode")} aria-label="Scansiona"><Icon name="scan" /></button>
          </div>
          {lk.kind === "loading" && <div class="row" style={{ marginTop: 12 }}><div class="spinner" />Cerco il prodotto online…</div>}
          {lk.kind === "found" && (
            <div class="found">
              <div class="row" style={{ color: "var(--green)", fontWeight: 600, fontSize: 14 }}>
                <Icon name={lk.fromHistory ? "history" : "check"} size={18} />
                <span class="grow">{lk.fromHistory ? "Dati dal tuo archivio" : "Trovato su Open Food Facts"}</span>
                <a class="text-btn row" style={{ gap: 4, textDecoration: "none" }} href={webSearchUrl(form.barcode, form.name)} target="_blank" rel="noopener"><Icon name="web" size={16} />Web</a>
              </div>
              <div class="row" style={{ alignItems: "flex-start", marginTop: 6, gap: 12 }}>
                {lk.info.imageUrl ? <img class="thumb" src={lk.info.imageUrl} alt="" /> : <FoodIconTile icon={suggestIcon(lk.info.name, lk.info.description)} size={84} />}
                <div class="grow">
                  <div class="bold">{lk.info.name}</div>
                  <div class="small muted">{[lk.info.brand, lk.info.packageSize].filter(Boolean).join(" · ")}</div>
                  {lk.info.description && lk.info.description !== lk.info.name && <div class="small" style={{ marginTop: 4 }}>{lk.info.description}</div>}
                  {lk.info.nutriscore && <NutriScore grade={lk.info.nutriscore} />}
                </div>
              </div>
              {lk.info.ingredients && (
                <>
                  <button class="text-btn row" style={{ gap: 2, paddingLeft: 0 }} onClick={() => setShowIngr(!showIngr)}>
                    Ingredienti<Icon name={showIngr ? "collapse" : "expand"} />
                  </button>
                  {showIngr && <div class="small">{lk.info.ingredients}</div>}
                </>
              )}
            </div>
          )}
          {(lk.kind === "notfound" || lk.kind === "error") && (
            <div class="notice">
              <div class="row bold"><span style={{ color: "var(--orange)" }}><Icon name={lk.kind === "notfound" ? "searchOff" : "cloudOff"} /></span>
                {lk.kind === "notfound" ? "Prodotto non trovato nel database" : lk.message}</div>
              <div class="small muted" style={{ marginTop: 4 }}>
                {lk.kind === "notfound" ? "Inserisci il nome a mano oppure cerca il codice sul web." : "Controlla la connessione e riprova, o inserisci i dati a mano."}
              </div>
              <div class="row" style={{ marginTop: 8 }}>
                {lk.kind === "notfound"
                  ? <a class="btn orange-tonal sm" style={{ textDecoration: "none" }} href={webSearchUrl(form.barcode)} target="_blank" rel="noopener"><Icon name="web" size={18} />Cerca sul web</a>
                  : <button class="btn orange-tonal sm" onClick={() => search()}>Riprova</button>}
              </div>
            </div>
          )}
        </section>

        <section class="section">
          <h2>Prodotto</h2>
          <div class="row" style={{ alignItems: "flex-start", gap: 12 }}>
            <button class="icon-edit" style={{ marginTop: 22 }} onClick={() => setOverlay("icon")} aria-label="Cambia icona">
              <FoodIconTile icon={shown} size={56} />
              <span class="pen"><Icon name="edit" /></span>
            </button>
            <label class={"field grow" + (errors && !form.name.trim() ? " error" : "")}>
              <span>Nome prodotto *</span>
              <input value={form.name} autoCapitalize="sentences" enterKeyHint="next"
                onInput={(e) => update({ name: e.currentTarget.value })}
                onBlur={() => suggestNow()}
                onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
              <div class="hint">
                {errors && !form.name.trim() ? "Inserisci il nome"
                  : form.name.trim() ? (iconManual ? "Icona scelta da te · tocca l'icona per cambiarla" : `Icona suggerita: ${shown.label} · tocca per cambiarla`) : ""}
              </div>
            </label>
          </div>
          <div class="row" style={{ marginTop: 10, alignItems: "flex-start" }}>
            <label class="field" style={{ flex: 1.4 }}><span>Marca</span>
              <input value={form.brand} autoCapitalize="words" onInput={(e) => update({ brand: e.currentTarget.value })} /></label>
            <label class="field" style={{ flex: 1 }}><span>Formato</span>
              <input value={form.packageSize} placeholder="500 g" onInput={(e) => update({ packageSize: e.currentTarget.value })} /></label>
          </div>
          <label class="field" style={{ marginTop: 10 }}><span>Descrizione</span>
            <textarea rows={2} value={form.description} onInput={(e) => update({ description: e.currentTarget.value })} onBlur={() => suggestNow()} /></label>
        </section>

        <section class="section">
          <h2>Quantità e posizione</h2>
          <div class="row">
            <div class="grow">Quantità</div>
            <div class="stepper">
              <button class="round-btn" onClick={() => update({ quantity: Math.max(1, form.quantity - 1) })} aria-label="Meno"><Icon name="remove" /></button>
              <div style={{ width: 44, textAlign: "center", fontSize: 24, fontWeight: 700 }}>{form.quantity}</div>
              <button class="round-btn" onClick={() => update({ quantity: Math.min(999, form.quantity + 1) })} aria-label="Più"><Icon name="add" /></button>
            </div>
          </div>
          <div class="segmented">
            {(Object.keys(LOCATIONS) as LocationKey[]).map((k) => (
              <button class={locationOf(form.location) === k ? "on" : ""} onClick={() => update({ location: k })}>{LOCATIONS[k].emoji} {LOCATIONS[k].label}</button>
            ))}
          </div>
        </section>

        <section class="section">
          <h2><Icon name="calendar" />Data di scadenza *</h2>
          <label class={"opened-row" + (isOpened(form) ? " on" : "")}>
            <span style={{ fontSize: 22 }}>📦</span>
            <div class="grow">
              <div class="bold">Confezione aperta</div>
              <div class="small muted">{isOpened(form) ? `Aperta il ${formatShort(epochDayOfMillis(form.openedAt))}` : "Attivala quando apri il prodotto"}</div>
            </div>
            <input type="checkbox" class="switch" checked={isOpened(form)} aria-label="Confezione aperta"
              onChange={(e) => {
                if (e.currentTarget.checked) {
                  const prev = editing ? repo.get(id!)?.openedAt : 0;
                  update({ openedAt: prev && prev > 0 ? prev : Date.now() });
                  setOverlay("opened");
                } else update({ openedAt: 0 });
              }} />
          </label>
          <label class={`expiry-box ${st ? "st-" + st : ""} ${errors && !expirySet ? "err" : ""}`}>
            <div class="circle"><Icon name="calendar" /></div>
            <div class="grow">
              {expirySet ? (
                <><div class="bold" style={{ color: "var(--oc)" }}>{formatLong(form.expiryEpochDay)}</div>
                  <div style={{ color: "var(--oc)", fontWeight: 600 }}>{daysLabel(days!)}</div></>
              ) : (
                <><div class="bold" style={errors ? { color: "var(--coral)" } : undefined}>Scegli la data</div>
                  <div class="small muted">Tocca per aprire il calendario</div></>
              )}
            </div>
            <input type="date" value={expirySet ? toIso(form.expiryEpochDay) : ""}
              onChange={(e) => { const v = e.currentTarget.value; if (v) { update({ expiryEpochDay: fromIso(v) }); setExpirySet(true); } }} />
          </label>
          <button class="btn tonal" style={{ marginTop: 10, height: 48 }} onClick={() => setOverlay("date")}>
            <Icon name="docScan" size={20} />Leggi la data dalla confezione
          </button>
          <div class="row" style={{ flexWrap: "wrap", gap: 8, marginTop: 10 }}>
            {([["+3 giorni", (t: number) => addDays(t, 3)], ["+1 settimana", (t: number) => addDays(t, 7)], ["+2 settimane", (t: number) => addDays(t, 14)],
              ["+1 mese", (t: number) => addMonths(t, 1)], ["+3 mesi", (t: number) => addMonths(t, 3)], ["+1 anno", (t: number) => addMonths(t, 12)]] as const).map(([l, f]) => (
              <button class="chip" onClick={() => { update({ expiryEpochDay: f(todayEpochDay()) }); setExpirySet(true); }}>{l}</button>
            ))}
          </div>
          {editing && expirySet && (
            <button class="text-btn row" style={{ gap: 6, marginTop: 8 }} onClick={() => openIcs([form], getState().prefs.leadDays)}>
              <Icon name="bell" size={18} />Aggiungi promemoria al Calendario
            </button>
          )}
        </section>
      </div>

      <div class="bottom-bar"><div>
        <button class="btn" onClick={save}><Icon name="save" />{editing ? "Salva modifiche" : "Salva prodotto"}</button>
      </div></div>

      {overlay === "barcode" && (
        <BarcodeScanner onClose={() => setOverlay(null)} onResult={(code) => { setOverlay(null); update({ barcode: code }); search(code); }} />
      )}
      {overlay === "date" && (
        <DateScanner onClose={() => setOverlay(null)} onResult={(d) => { setOverlay(null); update({ expiryEpochDay: d }); setExpirySet(true); }} />
      )}
      {overlay === "icon" && (
        <IconPicker current={shown.emoji} suggested={suggested} suggestions={iconSuggestions(form.name, form.description)} onClose={() => setOverlay(null)}
          onPick={(i) => { update({ icon: i.emoji }); setIconManual(i.emoji !== suggested.emoji); setOverlay(null); }} />
      )}
      {overlay === "opened" && (
        <OpenedProposal current={expirySet ? form.expiryEpochDay : null}
          onAccept={(d) => { update({ expiryEpochDay: d }); setExpirySet(true); setOverlay(null); }}
          onKeep={() => setOverlay(null)} />
      )}
      {overlay === "delete" && (
        <Dialog onClose={() => setOverlay(null)}>
          <h2>Eliminare il prodotto?</h2>
          <div class="muted">"{form.name}" verrà spostato negli eliminati: potrai ripristinarlo o cancellarlo definitivamente da lì.</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setOverlay(null)}>Annulla</button>
            <button class="text-btn" style={{ color: "var(--coral)" }} onClick={() => { const orig = repo.get(form.id); if (orig) repo.trash(orig); back(); }}>Elimina</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

const NUTRI: Record<string, string> = { a: "#038141", b: "#85BB2F", c: "#FECB02", d: "#EE8100", e: "#E63E11" };
function NutriScore({ grade }: { grade: string }) {
  return (
    <div class="nutri"><span class="l">Nutri-Score</span>
      {Object.entries(NUTRI).map(([g, c]) => <i class={g === grade ? "on" : ""} style={{ background: c }}>{g.toUpperCase()}</i>)}
    </div>
  );
}
