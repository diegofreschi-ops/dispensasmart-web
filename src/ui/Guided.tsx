import { useEffect, useRef, useState } from "preact/hooks";
import { findIcon, iconSuggestions, suggestIcon } from "../lib/foodIcons";
import { emptyProduct, isOpened, LOCATIONS, type LocationKey, type Product } from "../lib/model";
import { lookup, type ProductInfo } from "../lib/off";
import { getState, repo } from "../lib/store";
import { BarcodeScanner } from "./BarcodeScanner";
import { back, Dialog, IconPicker, setLeaveGuard, showSnack } from "./common";
import { DateScanner } from "./DateScanner";
import { Icon } from "./Icon";
import { OpenedProposal } from "./OpenedProposal";
import { BarcodeSection, ExpirySection, ProductSection, type LookupState } from "./ProductSections";

const STEPS = ["Prodotto", "Conservazione", "Scadenza"] as const;

/**
 * Inserimento guidato, dopo la scansione del codice a barre:
 * 1) dati del prodotto, 2) quantità e posizione, 3) data di scadenza (come nel modulo, con lettura facoltativa), poi salva.
 */
/** fromSearch: aperto da "Aggiungi" dopo la ricerca col codice; indietro dalla prima pagina torna all'elenco con conferma */
export function Guided({ barcode = "", fromSearch = false }: { barcode?: string; fromSearch?: boolean }) {
  const [step, setStep] = useState(0);
  const [lk, setLk] = useState<LookupState>(barcode ? { kind: "loading" } : { kind: "idle" });
  const [form, setForm] = useState<Product>(() => ({ ...emptyProduct(), barcode, location: "" }));
  const [overlay, setOverlay] = useState<"barcode" | "icon" | "date" | "opened" | "leave" | null>(null);
  const [iconManual, setIconManual] = useState(false);
  const iconManualRef = useRef(false);
  iconManualRef.current = iconManual;
  const lookupSeq = useRef(0);
  const [expirySet, setExpirySet] = useState(false);
  const [openedSet, setOpenedSet] = useState(false);
  const [openedClamped, setOpenedClamped] = useState(false);
  const [errors, setErrors] = useState(false);
  const expiryRef = useRef<HTMLElement>(null);
  const openedRef = useRef<HTMLDivElement>(null);
  const update = (patch: Partial<Product>) => setForm((f) => ({ ...f, ...patch }));
  const stepRef = useRef(step);
  stepRef.current = step;
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;

  async function search(code = form.barcode) {
    code = code.trim();
    if (!code) return;
    const seq = ++lookupSeq.current;
    setLk({ kind: "loading" });
    const known = await repo.findByBarcode(code);
    if (seq !== lookupSeq.current) return;
    const apply = (i: ProductInfo) => setForm((f) => {
      const next = {
        ...f, name: i.name || f.name, brand: i.brand || f.brand, description: i.description || f.description, ingredients: i.ingredients,
        nutriscore: i.nutriscore, packageSize: i.packageSize || f.packageSize, imageUrl: i.imageUrl,
      };
      if (!iconManualRef.current && next.name) next.icon = suggestIcon(next.name, next.description).emoji;
      return next;
    });
    if (known) {
      // la posizione di un nuovo prodotto la sceglie l'utente
      const info: ProductInfo = {
        barcode: code, name: known.name, brand: known.brand, description: known.description, ingredients: known.ingredients,
        nutriscore: known.nutriscore, packageSize: known.packageSize, imageUrl: known.imageUrl,
      };
      apply(info); setLk({ kind: "found", info, fromHistory: true }); return;
    }
    const r = await lookup(code);
    if (seq !== lookupSeq.current) return;
    if (r.kind === "found") { apply(r.info); setLk({ kind: "found", info: r.info, fromHistory: false }); }
    else setLk(r);
  }
  useEffect(() => { if (barcode) search(); }, []);

  // Gesto/tasto "indietro": torna al passo precedente invece di uscire
  useEffect(() => {
    setLeaveGuard(() => {
      if (overlayRef.current === "date") { setOverlay(null); return true; }
      if (stepRef.current > 0) { setStep(stepRef.current - 1); return true; }
      if (fromSearch) { setOverlay("leave"); return true; }
      return false; });
    return () => setLeaveGuard(null);
  }, []);

  /** Scadenza a confezione aperta: mai oltre la data di etichetta. */
  function setOpenedExpiry(d: number) {
    const late = expirySet && d > form.expiryEpochDay;
    update({ openedExpiryEpochDay: late ? form.expiryEpochDay : d });
    setOpenedSet(true);
    setOpenedClamped(late);
  }
  function setLabelExpiry(d: number) {
    setForm((f) => ({ ...f, expiryEpochDay: d, ...(openedSet && f.openedExpiryEpochDay > d ? { openedExpiryEpochDay: d } : {}) }));
    if (openedSet && form.openedExpiryEpochDay > d) setOpenedClamped(true);
    setExpirySet(true);
  }
  function toggleOpened(checked: boolean) {
    setOpenedClamped(false);
    // aprendo la confezione si propone la scadenza a confezione aperta
    if (checked) { update({ openedAt: Date.now() }); setOpenedSet(false); setOverlay("opened"); }
    else { update({ openedAt: 0 }); setOpenedSet(false); }
  }

  function save() {
    const opened = isOpened(form);
    if (!expirySet || (opened && !openedSet)) {
      setErrors(true);
      showSnack(!expirySet ? "Inserisci la data di scadenza per salvare il prodotto" : "Inserisci la scadenza a confezione aperta");
      (!expirySet ? expiryRef : openedRef).current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const name = form.name.trim();
    repo.upsert({
      ...form, name, openedExpiryEpochDay: opened ? form.openedExpiryEpochDay : form.expiryEpochDay,
      addedAt: Date.now(), barcode: form.barcode.trim(), icon: iconManual ? form.icon : suggestIcon(name, form.description).emoji,
    });
    showSnack(`Salvato: ${name}`);
    setLeaveGuard(null);
    back();
  }

  if (overlay === "date") {
    return <DateScanner onResult={(d) => { setOverlay(null); setLabelExpiry(d); }} onClose={() => setOverlay(null)}
      onBack={() => setOverlay(null)} backLabel="Indietro: scadenza" />;
  }

  /** Dalla prima pagina, indietro torna alla scansione del codice. */
  const toScanner = () => { setLeaveGuard(null); location.replace("#/?guidedscan=1"); };
  const goBack = () => (step > 0 ? setStep(step - 1) : fromSearch ? setOverlay("leave") : toScanner());
  const leaveToList = () => { setOverlay(null); setLeaveGuard(null); back(); };

  const suggested = suggestIcon(form.name, form.description);
  const shown = form.icon ? findIcon(form.icon) : suggested;
  const suggestNow = () => { if (!iconManual && form.name.trim()) update({ icon: suggestIcon(form.name, form.description).emoji }); };
  const loc = form.location as LocationKey | "";
  const next = () => {
    suggestNow();
    setForm((f) => ({ ...f, name: f.name.trim(), brand: f.brand.trim(), packageSize: f.packageSize.trim(), description: f.description.trim() }));
    setStep(1);
  };

  return (
    <>
      <div class="topbar">
        <button class="icon-btn" onClick={goBack} aria-label="Indietro"><Icon name="back" /></button>
        <h1>Inserimento guidato</h1>
      </div>
      <div class="steps">
        {STEPS.map((s, i) => (
          <>
            <div class={"step" + (i < step ? " done" : i === step ? " on" : "")}>
              <span class="dot">{i < step ? <Icon name="check" size={16} /> : i + 1}</span>{s}
            </div>
            {i < STEPS.length - 1 && <div class={"step-line" + (i < step ? " done" : "")} />}
          </>
        ))}
      </div>

      <div class="page">
        {step === 0 && (<>
          {/* stessa pagina del modulo: codice a barre con il risultato della ricerca e dati del prodotto */}
          <BarcodeSection barcode={form.barcode} name={form.name} lk={lk} onBarcode={(b) => update({ barcode: b })}
            onSearch={() => search()} onScan={() => setOverlay("barcode")} />
          <ProductSection form={form} update={update} shown={shown} iconManual={iconManual} error={false}
            onPickIcon={() => setOverlay("icon")} onSuggest={suggestNow} />
        </>)}

        {step === 1 && (<>
          <div class="guided-q">Dove lo conservi?</div>
          <section class="section">
            <div class="bold" style={{ fontSize: "calc(17px * var(--ts, 1))" }}>{form.name}</div>
            <div class="small muted" style={{ margin: "14px 0 8px", fontWeight: 600 }}>Posizione *</div>
            <div class="loc-tiles">
              {(Object.keys(LOCATIONS) as LocationKey[]).map((k) => (
                <button class={loc === k ? "on" : ""} aria-pressed={loc === k} onClick={() => update({ location: k })}>
                  <span class="e">{LOCATIONS[k].emoji}</span>{LOCATIONS[k].label}
                </button>
              ))}
            </div>
            <div class="row" style={{ marginTop: 18 }}>
              <div class="grow">Quantità</div>
              <div class="stepper">
                <button class="round-btn" onClick={() => update({ quantity: Math.max(1, form.quantity - 1) })} aria-label="Meno"><Icon name="remove" /></button>
                <div style={{ width: 44, textAlign: "center", fontSize: "calc(24px * var(--ts, 1))", fontWeight: 700 }}>{form.quantity}</div>
                <button class="round-btn" onClick={() => update({ quantity: Math.min(999, form.quantity + 1) })} aria-label="Più"><Icon name="add" /></button>
              </div>
            </div>
          </section>
          <div class="small muted" style={{ padding: "0 8px" }}>Poi inserisci la data di scadenza: puoi anche leggerla dalla confezione.</div>
        </>)}
        {step === 2 && (<>
          <div class="bold" style={{ fontSize: "calc(17px * var(--ts, 1))", padding: "0 4px" }}>{form.name}</div>
          <ExpirySection form={form} lead={getState().prefs.leadDays} errors={errors} expirySet={expirySet} openedSet={openedSet}
            openedClamped={openedClamped} onLabel={setLabelExpiry} onOpened={setOpenedExpiry} onToggleOpened={toggleOpened}
            onScanDate={() => setOverlay("date")} sectionRef={expiryRef} openedRef={openedRef} />
        </>)}
      </div>

      <div class="bottom-bar"><div>
        <div class="row guided-nav">
          <button class="btn outline" onClick={goBack}><Icon name="back" />Indietro</button>
          {step === 0
            ? <button class="btn" disabled={lk.kind === "loading" || !form.name.trim()} onClick={next}>Avanti<Icon name="forward" /></button>
            : step === 1
              ? <button class="btn" disabled={!loc} onClick={() => setStep(2)}>Avanti<Icon name="forward" /></button>
              : <button class="btn" onClick={save}><Icon name="save" />Salva prodotto</button>}
        </div>
      </div></div>

      {overlay === "leave" && (
        <Dialog onClose={() => setOverlay(null)}>
          <h2>Tornare all'elenco?</h2>
          <div class="muted">Il prodotto non è ancora salvato: i dati inseriti andranno persi.</div>
          <div class="actions">
            <button class="text-btn" onClick={() => setOverlay(null)}>Resta</button>
            <button class="text-btn" style={{ fontWeight: 800 }} onClick={leaveToList}>Torna all'elenco</button>
          </div>
        </Dialog>
      )}
      {overlay === "barcode" && (
        <BarcodeScanner onClose={() => setOverlay(null)} onResult={(code) => { setOverlay(null); update({ barcode: code }); search(code); }} />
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
    </>
  );
}
