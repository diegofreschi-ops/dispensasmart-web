import { useEffect, useRef, useState } from "preact/hooks";
import { fromIso, toIso, todayEpochDay } from "../lib/dates";
import { suggestIcon } from "../lib/foodIcons";
import { emptyProduct, LOCATIONS, type LocationKey, type Product } from "../lib/model";
import { lookup, webSearchUrl, type ProductInfo } from "../lib/off";
import { repo } from "../lib/store";
import { back, Dialog, FoodIconTile, setLeaveGuard, showSnack } from "./common";
import { DateScanner } from "./DateScanner";
import { NutriScore } from "./Edit";
import { Icon } from "./Icon";

type Lookup =
  | { kind: "loading" } | { kind: "found"; info: ProductInfo; fromHistory: boolean }
  | { kind: "notfound" } | { kind: "error"; message: string };

const STEPS = ["Prodotto", "Conservazione", "Scadenza"] as const;

/**
 * Inserimento guidato, dopo la scansione del codice a barre:
 * 1) dati del prodotto, 2) quantità e posizione, 3) lettura della scadenza; confermata la data salva e chiude.
 */
export function Guided({ barcode }: { barcode: string }) {
  const [step, setStep] = useState(0);
  const [lk, setLk] = useState<Lookup>({ kind: "loading" });
  const [form, setForm] = useState<Product>(() => ({ ...emptyProduct(), barcode, location: "" }));
  const [showIngr, setShowIngr] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [calDate, setCalDate] = useState(() => toIso(todayEpochDay() + 7));
  const update = (patch: Partial<Product>) => setForm((f) => ({ ...f, ...patch }));
  const stepRef = useRef(step);
  stepRef.current = step;

  async function search() {
    setLk({ kind: "loading" });
    const known = await repo.findByBarcode(barcode);
    const apply = (i: ProductInfo) => setForm((f) => ({
      ...f, name: i.name || f.name, brand: i.brand, description: i.description, ingredients: i.ingredients,
      nutriscore: i.nutriscore, packageSize: i.packageSize, imageUrl: i.imageUrl,
    }));
    if (known) {
      // la posizione di un nuovo prodotto la sceglie l'utente
      const info: ProductInfo = {
        barcode, name: known.name, brand: known.brand, description: known.description, ingredients: known.ingredients,
        nutriscore: known.nutriscore, packageSize: known.packageSize, imageUrl: known.imageUrl,
      };
      apply(info); setLk({ kind: "found", info, fromHistory: true }); return;
    }
    const r = await lookup(barcode);
    if (r.kind === "found") { apply(r.info); setLk({ kind: "found", info: r.info, fromHistory: false }); }
    else setLk(r);
  }
  useEffect(() => { search(); }, []);

  // Gesto/tasto "indietro": torna al passo precedente invece di uscire
  useEffect(() => {
    setLeaveGuard(() => { if (stepRef.current > 0) { setStep(stepRef.current - 1); return true; } return false; });
    return () => setLeaveGuard(null);
  }, []);

  function saveWith(expiry: number) {
    const name = form.name.trim();
    repo.upsert({
      ...form, name, expiryEpochDay: expiry, openedExpiryEpochDay: expiry,
      addedAt: Date.now(), icon: suggestIcon(name, form.description).emoji,
    });
    showSnack(`Salvato: ${name}`);
    setLeaveGuard(null);
    back();
  }

  if (step === 2) return <DateScanner onResult={saveWith} onClose={() => setStep(1)} />;

  const needsName = lk.kind === "notfound" || lk.kind === "error" || (lk.kind === "found" && !lk.info.name);
  const loc = form.location as LocationKey | "";

  return (
    <>
      <div class="topbar">
        <button class="icon-btn" onClick={() => (step === 0 ? back() : setStep(step - 1))} aria-label="Indietro"><Icon name="back" /></button>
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
          <div class="guided-q">Ecco il prodotto che hai scansionato</div>
          <section class="section">
            <div class="small muted">Codice {barcode}</div>
            {lk.kind === "loading" && <div class="row" style={{ padding: "20px 0", gap: 12 }}><div class="spinner" />Cerco il prodotto…</div>}
            {lk.kind === "found" && (
              <div class="found">
                <div class="row" style={{ color: "var(--green)", fontWeight: 600, fontSize: 14 }}>
                  <Icon name={lk.fromHistory ? "history" : "check"} size={18} />
                  <span class="grow">{lk.fromHistory ? "Dati dal tuo archivio" : "Trovato su Open Food Facts"}</span>
                  <a class="text-btn row" style={{ gap: 4, textDecoration: "none" }} href={webSearchUrl(barcode, form.name)} target="_blank" rel="noopener"><Icon name="web" size={16} />Web</a>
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
                {lk.info.ingredients && (<>
                  <button class="text-btn row" style={{ gap: 2, paddingLeft: 0 }} onClick={() => setShowIngr(!showIngr)}>
                    Ingredienti<Icon name={showIngr ? "collapse" : "expand"} />
                  </button>
                  {showIngr && <div class="small">{lk.info.ingredients}</div>}
                </>)}
              </div>
            )}
            {(lk.kind === "notfound" || lk.kind === "error") && (
              <div class="row" style={{ marginTop: 12, gap: 8 }}>
                <span style={{ color: "var(--orange)" }}><Icon name={lk.kind === "notfound" ? "searchOff" : "cloudOff"} /></span>
                <span class="grow">{lk.kind === "notfound" ? "Non ho trovato questo prodotto online." : "Non riesco a cercare il prodotto: controlla la connessione."}</span>
                {lk.kind === "error" && <button class="text-btn" onClick={search}>Riprova</button>}
              </div>
            )}
            {needsName && (
              <label class="field" style={{ marginTop: 12 }}>
                <span>Nome del prodotto *</span>
                <input value={form.name} autoCapitalize="sentences" onInput={(e) => update({ name: e.currentTarget.value })} />
              </label>
            )}
          </section>
        </>)}

        {step === 1 && (<>
          <div class="guided-q">Dove lo conservi?</div>
          <section class="section">
            <div class="bold" style={{ fontSize: 17 }}>{form.name}</div>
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
                <div style={{ width: 44, textAlign: "center", fontSize: 24, fontWeight: 700 }}>{form.quantity}</div>
                <button class="round-btn" onClick={() => update({ quantity: Math.min(999, form.quantity + 1) })} aria-label="Più"><Icon name="add" /></button>
              </div>
            </div>
          </section>
          <div class="small muted" style={{ padding: "0 8px" }}>Poi inquadra la data di scadenza sulla confezione: confermata la data, il prodotto viene salvato.</div>
        </>)}
      </div>

      <div class="bottom-bar"><div>
        {step === 0
          ? <button class="btn" disabled={lk.kind === "loading" || !form.name.trim()} onClick={() => { update({ name: form.name.trim() }); setStep(1); }}>Avanti<Icon name="forward" /></button>
          : <>
            <button class="btn" disabled={!loc} onClick={() => setStep(2)}><Icon name="docScan" />Avanti: leggi la scadenza</button>
            <button class="text-btn guided-cal" disabled={!loc} onClick={() => setCalendar(true)}><Icon name="calendar" size={18} />Oppure scegli la data dal calendario</button>
          </>}
      </div></div>

      {calendar && (
        <Dialog onClose={() => setCalendar(false)}>
          <h3>Data di scadenza</h3>
          <input type="date" class="guided-date" aria-label="Data di scadenza" value={calDate} onInput={(e) => setCalDate(e.currentTarget.value)} />
          <div class="row" style={{ justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
            <button class="text-btn" onClick={() => setCalendar(false)}>Annulla</button>
            <button class="btn sm" disabled={!calDate} onClick={() => saveWith(fromIso(calDate))}>Salva</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
