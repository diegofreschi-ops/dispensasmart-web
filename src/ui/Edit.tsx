import { useEffect, useRef, useState } from "preact/hooks";
import { addDays, addMonths, daysLabel, epochDayOfMillis, formatLong, formatShort, fromIso, statusOf, toIso, todayEpochDay } from "../lib/dates";
import { findIcon, iconSuggestions, suggestIcon, type FoodIcon } from "../lib/foodIcons";
import { openIcs } from "../lib/ics";
import { effectiveExpiry, emptyProduct, isOpened, LOCATIONS, locationOf, type LocationKey, type Product } from "../lib/model";
import { lookup, webSearchUrl, type ProductInfo } from "../lib/off";
import { getState, repo, useStore } from "../lib/store";
import { BarcodeScanner } from "./BarcodeScanner";
import { back, Dialog, FoodIconTile, go, IconPicker, setLeaveGuard, showSnack } from "./common";
import { findSimilar, type SimilarMatch } from "../lib/similar";
import { OpenedProposal } from "./OpenedProposal";
import { OPENED_OPTIONS } from "./openedOptions";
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
  // Nuovo prodotto: posizione vuota, la sceglie sempre l'utente
  const [form, setForm] = useState<Product>(() => newForm());
  const [expirySet, setExpirySet] = useState(false);
  /** La scadenza a confezione aperta è stata scelta (obbligatoria se la confezione è aperta). */
  const [openedSet, setOpenedSet] = useState(false);
  /** La data scelta superava l'etichetta ed è stata riportata alla data di etichetta. */
  const [openedClamped, setOpenedClamped] = useState(false);
  const [iconManual, setIconManual] = useState(false);
  const [loaded, setLoaded] = useState(!editing);
  const [lk, setLk] = useState<LookupState>({ kind: "idle" });
  const [errors, setErrors] = useState(false);
  const [overlay, setOverlay] = useState<"barcode" | "date" | "icon" | "delete" | "opened" | null>(null);
  const [showIngr, setShowIngr] = useState(false);
  const lookupSeq = useRef(0);
  /** Il modulo com'era all'apertura, per capire se ci sono modifiche non salvate. */
  const [initialKey, setInitialKey] = useState<string | null>(() => (editing ? null : formKey(newForm(), false, false)));
  /** Azione in attesa di conferma (uscire o aprire un altro prodotto). */
  const [pending, setPending] = useState<(() => void) | null>(null);
  const leaving = useRef(false);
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
    setOpenedSet(isOpened(p));
    if (p.description || p.imageUrl) setLk({ kind: "found", info: toInfo(p), fromHistory: true });
    setInitialKey(formKey({ ...p, icon: p.icon || auto }, true, isOpened(p)));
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
      // la posizione di un nuovo prodotto non viene copiata dall'archivio
      applyInfo(toInfo(known), true, editing ? known.location : undefined);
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

  const dirty = initialKey !== null && formKey(form, expirySet, openedSet) !== initialKey;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  // Gesto/tasto "indietro" del browser e chiusura della pagina con modifiche non salvate
  useEffect(() => {
    setLeaveGuard(() => {
      if (leaving.current || !dirtyRef.current) return false;
      setPending(() => back);
      return true;
    });
    const unload = (e: BeforeUnloadEvent) => { if (dirtyRef.current && !leaving.current) e.preventDefault(); };
    addEventListener("beforeunload", unload);
    return () => { setLeaveGuard(null); removeEventListener("beforeunload", unload); };
  }, []);

  /** Esce subito se non ci sono modifiche, altrimenti chiede conferma. */
  const leave = (action: () => void) => {
    if (dirty) setPending(() => action);
    else { leaving.current = true; action(); }
  };
  const exitNow = (action: () => void) => { leaving.current = true; action(); };

  const nameRef = useRef<HTMLElement>(null);
  const expiryRef = useRef<HTMLElement>(null);
  const locationRef = useRef<HTMLElement>(null);
  const openedRef = useRef<HTMLDivElement>(null);

  /** Imposta la scadenza a confezione aperta: mai oltre la data di etichetta. */
  function setOpenedExpiry(d: number) {
    const late = expirySet && d > form.expiryEpochDay;
    update({ openedExpiryEpochDay: late ? form.expiryEpochDay : d });
    setOpenedSet(true);
    setOpenedClamped(late);
  }
  /** Cambiando l'etichetta, una scadenza a confezione aperta successiva viene riportata all'etichetta. */
  function setLabelExpiry(d: number) {
    setForm((f) => ({ ...f, expiryEpochDay: d, ...(openedSet && f.openedExpiryEpochDay > d ? { openedExpiryEpochDay: d } : {}) }));
    if (openedSet && form.openedExpiryEpochDay > d) setOpenedClamped(true);
    setExpirySet(true);
  }
  const opened = isOpened(form);
  // a confezione aperta la data di etichetta resta visibile ma non si modifica (finché manca si può inserire)
  const labelLocked = opened && expirySet;
  const noOpenedExpiry = opened && !openedSet;

  function save(after: () => void = back) {
    const noLocation = !form.location;
    if (!form.name.trim() || !expirySet || noLocation || noOpenedExpiry) {
      setErrors(true);
      const noName = !form.name.trim();
      // Messaggio e scorrimento fino al campo da completare.
      // Priorità: posizione, scadenza di etichetta, scadenza a confezione aperta, nome
      showSnack(noLocation ? "Scegli dove conservi il prodotto: Frigo, Freezer o Dispensa"
        : !expirySet && noName ? "Inserisci il nome e la data di scadenza"
        : !expirySet ? "Inserisci la data di scadenza per salvare il prodotto"
        : noOpenedExpiry ? "Inserisci la scadenza a confezione aperta" : "Inserisci il nome del prodotto");
      (noLocation ? locationRef : !expirySet ? expiryRef : noOpenedExpiry ? openedRef : nameRef).current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const p: Product = {
      ...form, name: form.name.trim(), brand: form.brand.trim(), barcode: form.barcode.trim(),
      description: form.description.trim(), packageSize: form.packageSize.trim(),
      icon: iconManual ? form.icon : suggestIcon(form.name, form.description).emoji,
      // confezione chiusa: la scadenza a confezione aperta riparte da quella di etichetta
      openedExpiryEpochDay: opened ? Math.min(form.openedExpiryEpochDay, form.expiryEpochDay) : form.expiryEpochDay,
    };
    repo.upsert(p);
    exitNow(after);
  }

  const days = expirySet ? form.expiryEpochDay - todayEpochDay() : null;
  const st = days !== null ? statusOf(days, lead) : null;
  const oDays = openedSet ? form.openedExpiryEpochDay - todayEpochDay() : null;
  const oSt = oDays !== null ? statusOf(oDays, lead) : null;
  const openedTooLate = openedSet && expirySet && form.openedExpiryEpochDay > form.expiryEpochDay;
  const shown = form.icon ? findIcon(form.icon) : suggested;
  const lastEdit = editing && form.updatedBy ? form : null;
  const similar = findSimilar(products ?? [], form.name, form.barcode, editing ? id! : null);

  if (!loaded) return <div class="empty muted"><div class="spinner" style={{ margin: "0 auto" }} /></div>;

  return (
    <>
      <div class="topbar">
        <button class="icon-btn" onClick={() => leave(back)} aria-label="Indietro"><Icon name="back" /></button>
        <h1>{editing ? "Modifica prodotto" : "Nuovo prodotto"}</h1>
        {editing && <button class="icon-btn" style={{ color: "var(--coral)" }} onClick={() => setOverlay("delete")} aria-label="Elimina"><Icon name="delete" /></button>}
      </div>

      <div class="page">
        {editing && form.addedAt > 0 && (
          <div class="tiny muted" style={{ marginLeft: 8 }}>
            Inserito il {formatShort(epochDayOfMillis(form.addedAt))}
            {lastEdit && <div style={{ marginTop: 2 }}>Ultima modifica di {lastEdit.updatedBy} · {formatShort(epochDayOfMillis(lastEdit.updatedAt))}</div>}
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

        <section class="section scroll-target" ref={nameRef}>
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

        <section class="section scroll-target" ref={locationRef}>
          <h2>Quantità e posizione *</h2>
          <div class="row">
            <div class="grow">Quantità</div>
            <div class="stepper">
              <button class="round-btn" onClick={() => update({ quantity: Math.max(1, form.quantity - 1) })} aria-label="Meno"><Icon name="remove" /></button>
              <div style={{ width: 44, textAlign: "center", fontSize: 24, fontWeight: 700 }}>{form.quantity}</div>
              <button class="round-btn" onClick={() => update({ quantity: Math.min(999, form.quantity + 1) })} aria-label="Più"><Icon name="add" /></button>
            </div>
          </div>
          <div class={"segmented" + (errors && !form.location ? " err" : "")}>
            {(Object.keys(LOCATIONS) as LocationKey[]).map((k) => (
              <button class={form.location && locationOf(form.location) === k ? "on" : ""} onClick={() => update({ location: k })}>{LOCATIONS[k].emoji} {LOCATIONS[k].label}</button>
            ))}
          </div>
          {errors && !form.location && <div class="field-err">Scegli dove conservi il prodotto</div>}
        </section>

        <section class="section scroll-target" ref={expiryRef}>
          <h2><Icon name="calendar" />Data di scadenza *</h2>
          <div class="date-label">Scadenza di etichetta</div>
          <div class="row" style={{ gap: 10 }}>
            <label class={`expiry-box grow ${st ? "st-" + st : ""} ${errors && !expirySet ? "err" : ""} ${labelLocked ? "locked" : ""}`}>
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
              {labelLocked
                ? <span style={{ fontSize: 20 }} aria-label="Non modificabile">🔒</span>
                : <input type="date" aria-label="Scadenza di etichetta" value={expirySet ? toIso(form.expiryEpochDay) : ""}
                    onChange={(e) => { const v = e.currentTarget.value; if (v) setLabelExpiry(fromIso(v)); }} />}
            </label>
            {!labelLocked && (
              <button class="btn tonal scan-date" onClick={() => setOverlay("date")} aria-label="Leggi la data dalla confezione" title="Leggi la data dalla confezione">
                <Icon name="docScan" size={26} />
              </button>
            )}
          </div>
          {labelLocked ? (
            <div class="small muted" style={{ margin: "6px 0 0 4px" }}>Con la confezione aperta la data di etichetta non si modifica</div>
          ) : (
            <div class="row" style={{ flexWrap: "wrap", gap: 8, marginTop: 10 }}>
              {([["+3 giorni", (t: number) => addDays(t, 3)], ["+1 settimana", (t: number) => addDays(t, 7)], ["+2 settimane", (t: number) => addDays(t, 14)],
                ["+1 mese", (t: number) => addMonths(t, 1)], ["+3 mesi", (t: number) => addMonths(t, 3)], ["+1 anno", (t: number) => addMonths(t, 12)]] as const).map(([l, f]) => (
                <button class="chip" onClick={() => setLabelExpiry(f(todayEpochDay()))}>{l}</button>
              ))}
            </div>
          )}
          <label class={"opened-row" + (opened ? " on" : "")} style={{ marginTop: 14 }}>
            <span style={{ fontSize: 22 }}>📦</span>
            <div class="grow">
              <div class="bold">Confezione aperta</div>
              <div class="small muted">{opened ? `Aperta il ${formatShort(epochDayOfMillis(form.openedAt))}` : "Attivala quando apri il prodotto"}</div>
            </div>
            <input type="checkbox" class="switch" checked={opened} aria-label="Confezione aperta"
              onChange={(e) => {
                setOpenedClamped(false);
                if (e.currentTarget.checked) {
                  const orig = editing ? repo.get(id!) : undefined;
                  if (orig && isOpened(orig)) {
                    // riattivata: tornano i dati di apertura salvati
                    update({ openedAt: orig.openedAt, openedExpiryEpochDay: orig.openedExpiryEpochDay || orig.expiryEpochDay });
                    setOpenedSet(true);
                  } else {
                    // si propone la scadenza a confezione aperta, non la modifica dell'etichetta
                    update({ openedAt: Date.now() });
                    setOpenedSet(false);
                    setOverlay("opened");
                  }
                } else { update({ openedAt: 0 }); setOpenedSet(false); }
              }} />
          </label>
          {opened && (
            <div class="opened-block scroll-target" ref={openedRef}>
              <div class="date-label purple">Scadenza a confezione aperta *</div>
              <label class={`expiry-box ${oSt ? "st-" + oSt : ""} ${errors && !openedSet ? "err" : ""}`}>
                <div class="circle"><span style={{ fontSize: 22 }}>📦</span></div>
                <div class="grow">
                  {openedSet ? (
                    <><div class="bold" style={{ color: "var(--oc)" }}>{formatLong(form.openedExpiryEpochDay)}</div>
                      <div style={{ color: "var(--oc)", fontWeight: 600 }}>{daysLabel(oDays!)}</div></>
                  ) : (
                    <><div class="bold" style={errors ? { color: "var(--coral)" } : undefined}>Scegli la data</div>
                      <div class="small muted">Tocca per aprire il calendario</div></>
                  )}
                </div>
                <input type="date" aria-label="Scadenza a confezione aperta" value={openedSet ? toIso(form.openedExpiryEpochDay) : ""}
                  onChange={(e) => { const v = e.currentTarget.value; if (v) setOpenedExpiry(fromIso(v)); }} />
              </label>
              {errors && !openedSet && <div class="field-err">Inserisci la scadenza a confezione aperta</div>}
              {(openedClamped || openedTooLate) && (
                <div class="small muted" style={{ margin: "6px 0 0 4px" }}>
                  La scadenza a confezione aperta non può superare quella di etichetta{expirySet ? ` (${formatShort(form.expiryEpochDay)})` : ""}: vale la data di etichetta.
                </div>
              )}
              <div class="small muted bold" style={{ margin: "10px 0 6px 4px" }}>Contando da oggi:</div>
              <div class="row" style={{ flexWrap: "wrap", gap: 8 }}>
                {OPENED_OPTIONS.map(([l, f]) => <button class="chip" onClick={() => setOpenedExpiry(f(todayEpochDay()))}>{l}</button>)}
              </div>
            </div>
          )}
          {editing && expirySet && (
            <button class="text-btn row" style={{ gap: 6, marginTop: 8 }} onClick={() => openIcs([form], getState().prefs.leadDays)}>
              <Icon name="bell" size={18} />Aggiungi promemoria al Calendario
            </button>
          )}
        </section>

        <SimilarSection items={similar} lead={lead} editing={editing}
          onOpen={(pid) => leave(() => go(`#/edit/${encodeURIComponent(pid)}`))} />
      </div>

      <div class="bottom-bar"><div>
        <button class="btn" onClick={() => save()}><Icon name="save" />{editing ? "Salva modifiche" : "Salva prodotto"}</button>
      </div></div>

      {overlay === "barcode" && (
        <BarcodeScanner onClose={() => setOverlay(null)} onResult={(code) => { setOverlay(null); update({ barcode: code }); search(code); }} />
      )}
      {overlay === "date" && (
        <DateScanner onClose={() => setOverlay(null)} onResult={(d) => { setOverlay(null); setLabelExpiry(d); }} />
      )}
      {overlay === "icon" && (
        <IconPicker current={shown.emoji} suggested={suggested} suggestions={iconSuggestions(form.name, form.description)} onClose={() => setOverlay(null)}
          onPick={(i) => { update({ icon: i.emoji }); setIconManual(i.emoji !== suggested.emoji); setOverlay(null); }} />
      )}
      {overlay === "opened" && (
        <OpenedProposal label={expirySet ? form.expiryEpochDay : null}
          onAccept={(d) => { setOpenedExpiry(d); setOverlay(null); }}
          onLater={() => setOverlay(null)} />
      )}
      {overlay === "delete" && (
        <Dialog onClose={() => setOverlay(null)}>
          <h2>Eliminare il prodotto?</h2>
          <div class="muted">"{form.name}" verrà spostato negli eliminati: potrai ripristinarlo o cancellarlo definitivamente da lì.</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setOverlay(null)}>Annulla</button>
            <button class="text-btn" style={{ color: "var(--coral)" }} onClick={() => { const orig = repo.get(form.id); if (orig) repo.trash(orig); exitNow(back); }}>Elimina</button>
          </div>
        </Dialog>
      )}
      {pending && (
        <Dialog onClose={() => setPending(null)}>
          <h2>{editing ? "Salvare le modifiche?" : "Salvare il prodotto?"}</h2>
          <div class="muted">{editing
            ? `Hai modificato "${form.name.trim() || "questo prodotto"}". Se esci senza salvare, le modifiche andranno perse.`
            : "Il nuovo prodotto non è ancora stato salvato. Se esci senza salvare, i dati inseriti andranno persi."}</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setPending(null)}>Annulla</button>
            <button class="text-btn" style={{ color: "var(--coral)" }} onClick={() => { const a = pending; setPending(null); exitNow(a); }}>Non salvare</button>
            <button class="text-btn" style={{ fontWeight: 800 }} onClick={() => { const a = pending; setPending(null); save(a); }}>Salva</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

const newForm = (): Product => ({ ...emptyProduct(), location: "" });

/** Campi che contano per le "modifiche non salvate". */
function formKey(p: Product, expirySet: boolean, openedSet: boolean) {
  return JSON.stringify([
    p.name.trim(), p.brand.trim(), p.barcode.trim(), p.description.trim(), p.ingredients.trim(), p.nutriscore,
    p.packageSize.trim(), p.imageUrl, p.quantity, p.location, expirySet ? p.expiryEpochDay : null, p.icon, p.openedAt,
    isOpened(p) && openedSet ? p.openedExpiryEpochDay : null,
  ]);
}

/** Etichetta corta dei giorni residui per le righe compatte. */
const shortDays = (d: number) => (d < 0 ? "Scaduto" : d === 0 ? "Oggi" : d === 1 ? "Domani" : `${d} giorni`);

function SimilarSection({ items, lead, editing, onOpen }: { items: SimilarMatch[]; lead: number; editing: boolean; onOpen: (id: string) => void }) {
  if (!editing && items.length === 0) return null;
  return (
    <section class="section similar">
      <h2><Icon name="copy" />Prodotti simili{items.length ? ` (${items.length})` : ""}</h2>
      {items.length === 0 ? (
        <div class="muted">Nessun altro prodotto in dispensa con lo stesso codice a barre o, senza codice, con lo stesso nome.</div>
      ) : (
        <>
          <div class="small muted">{(items[0].sameBarcode ? "Con lo stesso codice a barre." : "Con lo stesso nome.")
            + (editing ? " Tocca per aprirli." : " Li hai già in dispensa: tocca per aprirli.")}</div>
          {items.map(({ product: p }) => {
            const d = effectiveExpiry(p) - todayEpochDay();
            const loc = LOCATIONS[locationOf(p.location)];
            return (
              <button class={`similar-row st-${statusOf(d, lead)}`} onClick={() => onOpen(p.id)}>
                <FoodIconTile icon={p.icon ? findIcon(p.icon) : suggestIcon(p.name, p.description)} size={44} />
                <div class="grow" style={{ minWidth: 0 }}>
                  <div class="bold ellipsis">{p.name}</div>
                  <div class="small muted ellipsis">{[p.brand, `${loc.emoji} ${loc.label}`, p.quantity > 1 ? `×${p.quantity}` : ""].filter(Boolean).join(" · ")}</div>
                </div>
                <div class="days">
                  <span class="pill">{shortDays(d)}</span>
                  <span class="tiny muted">{formatShort(effectiveExpiry(p))}</span>
                </div>
              </button>
            );
          })}
        </>
      )}
    </section>
  );
}

const NUTRI: Record<string, string> = { a: "#038141", b: "#85BB2F", c: "#FECB02", d: "#EE8100", e: "#E63E11" };
export function NutriScore({ grade }: { grade: string }) {
  return (
    <div class="nutri"><span class="l">Nutri-Score</span>
      {Object.entries(NUTRI).map(([g, c]) => <i class={g === grade ? "on" : ""} style={{ background: c }}>{g.toUpperCase()}</i>)}
    </div>
  );
}
