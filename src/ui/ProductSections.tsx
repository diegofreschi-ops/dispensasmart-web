import type { Ref } from "preact";
import { addDays, addMonths, daysLabel, epochDayOfMillis, formatLong, formatShort, fromIso, statusOf, toIso, todayEpochDay } from "../lib/dates";
import { isOpened } from "../lib/model";
import { OPENED_OPTIONS } from "./openedOptions";
import { useState } from "preact/hooks";
import { suggestIcon, type FoodIcon } from "../lib/foodIcons";
import type { Product } from "../lib/model";
import { webSearchUrl, type ProductInfo } from "../lib/off";
import { FoodIconTile } from "./common";
import { Icon } from "./Icon";

export type LookupState =
  | { kind: "idle" } | { kind: "loading" } | { kind: "found"; info: ProductInfo; fromHistory: boolean }
  | { kind: "notfound" } | { kind: "error"; message: string };

/** Codice a barre con il risultato della ricerca: lo stesso nel modulo e nell'inserimento guidato. */
export function BarcodeSection({ barcode, name, lk, onBarcode, onSearch, onScan }: {
  barcode: string; name: string; lk: LookupState; onBarcode: (b: string) => void; onSearch: () => void; onScan: () => void;
}) {
  return (
    <section class="section">
      <h2><Icon name="scan" />Codice a barre</h2>
      <div class="row">
        <label class="field grow">
          <input inputMode="numeric" placeholder="Codice (EAN)" value={barcode}
            onInput={(e) => onBarcode(e.currentTarget.value.replace(/[^0-9A-Za-z]/g, ""))}
            onKeyDown={(e) => { if (e.key === "Enter") { (e.target as HTMLInputElement).blur(); onSearch(); } }} enterKeyHint="search" />
        </label>
        {barcode && <button class="icon-btn" onClick={onSearch} aria-label="Cerca"><Icon name="search" /></button>}
        <button class="btn orange-tonal" style={{ width: 56, height: 52, padding: 0 }} onClick={onScan} aria-label="Scansiona"><Icon name="scan" /></button>
      </div>
      {lk.kind === "loading" && <div class="row" style={{ marginTop: 12 }}><div class="spinner" />Cerco il prodotto online…</div>}
      {lk.kind === "found" && <FoundCard info={lk.info} fromHistory={lk.fromHistory} webUrl={webSearchUrl(barcode, name)} />}
      {(lk.kind === "notfound" || lk.kind === "error") && (
        <div class="notice">
          <div class="row bold"><span style={{ color: "var(--orange)" }}><Icon name={lk.kind === "notfound" ? "searchOff" : "cloudOff"} /></span>
            {lk.kind === "notfound" ? "Prodotto non trovato nel database" : lk.message}</div>
          <div class="small muted" style={{ marginTop: 4 }}>
            {lk.kind === "notfound" ? "Inserisci il nome a mano oppure cerca il codice sul web." : "Controlla la connessione e riprova, o inserisci i dati a mano."}
          </div>
          <div class="row" style={{ marginTop: 8 }}>
            {lk.kind === "notfound"
              ? <a class="btn orange-tonal sm" style={{ textDecoration: "none" }} href={webSearchUrl(barcode)} target="_blank" rel="noopener"><Icon name="web" size={18} />Cerca sul web</a>
              : <button class="btn orange-tonal sm" onClick={onSearch}>Riprova</button>}
          </div>
        </div>
      )}
    </section>
  );
}

/** Dati del prodotto (icona, nome, marca, formato, descrizione): gli stessi nel modulo e nell'inserimento guidato. */
export function ProductSection({ form, update, shown, iconManual, error, onPickIcon, onSuggest, sectionRef }: {
  form: Product; update: (p: Partial<Product>) => void; shown: FoodIcon; iconManual: boolean; error: boolean;
  onPickIcon: () => void; onSuggest: () => void; sectionRef?: Ref<HTMLElement>;
}) {
  return (
    <section class="section scroll-target" ref={sectionRef}>
      <h2>Prodotto</h2>
      <div class="row" style={{ alignItems: "flex-start", gap: 12 }}>
        <button class="icon-edit" style={{ marginTop: 22 }} onClick={onPickIcon} aria-label="Cambia icona">
          <FoodIconTile icon={shown} size={56} />
          <span class="pen"><Icon name="edit" /></span>
        </button>
        <label class={"field grow" + (error ? " error" : "")}>
          <span>Nome prodotto *</span>
          <input value={form.name} autoCapitalize="sentences" enterKeyHint="next"
            onInput={(e) => update({ name: e.currentTarget.value })}
            onBlur={onSuggest}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
          <div class="hint">
            {error ? "Inserisci il nome"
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
        <textarea rows={2} value={form.description} onInput={(e) => update({ description: e.currentTarget.value })} onBlur={onSuggest} /></label>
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

/**
 * Data di scadenza: etichetta (con lettura dalla confezione e tasti rapidi), confezione aperta e relativa scadenza.
 * La stessa nel modulo e nell'inserimento guidato.
 */
export function ExpirySection({ form, lead, errors, expirySet, openedSet, openedClamped, onLabel, onOpened, onToggleOpened, onScanDate, onReminder, sectionRef, openedRef }: {
  form: Product; lead: number; errors: boolean; expirySet: boolean; openedSet: boolean; openedClamped: boolean;
  onLabel: (d: number) => void; onOpened: (d: number) => void; onToggleOpened: (on: boolean) => void; onScanDate: () => void; onReminder?: () => void;
  sectionRef?: Ref<HTMLElement>; openedRef?: Ref<HTMLDivElement>;
}) {
  const opened = isOpened(form);
  // a confezione aperta la data di etichetta resta visibile ma non si modifica (finché manca si può inserire)
  const labelLocked = opened && expirySet;
  const days = expirySet ? form.expiryEpochDay - todayEpochDay() : null;
  const st = days !== null ? statusOf(days, lead) : null;
  const oDays = openedSet ? form.openedExpiryEpochDay - todayEpochDay() : null;
  const oSt = oDays !== null ? statusOf(oDays, lead) : null;
  const openedTooLate = openedSet && expirySet && form.openedExpiryEpochDay > form.expiryEpochDay;
  return (
    <section class="section scroll-target" ref={sectionRef}>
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
            ? <span style={{ fontSize: "calc(20px * var(--ts, 1))" }} aria-label="Non modificabile">🔒</span>
            : <input type="date" aria-label="Scadenza di etichetta" value={expirySet ? toIso(form.expiryEpochDay) : ""}
                onChange={(e) => { const v = e.currentTarget.value; if (v) onLabel(fromIso(v)); }} />}
        </label>
        {!labelLocked && (
          <button class="btn tonal scan-date" onClick={onScanDate} aria-label="Leggi la data dalla confezione" title="Leggi la data dalla confezione">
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
            <button class="chip" onClick={() => onLabel(f(todayEpochDay()))}>{l}</button>
          ))}
        </div>
      )}
      <label class={"opened-row" + (opened ? " on" : "")} style={{ marginTop: 14 }}>
        <span style={{ fontSize: "calc(22px * var(--ts, 1))" }}>📦</span>
        <div class="grow">
          <div class="bold">Confezione aperta</div>
          <div class="small muted">{opened ? `Aperta il ${formatShort(epochDayOfMillis(form.openedAt))}` : "Attivala quando apri il prodotto"}</div>
        </div>
        <input type="checkbox" class="switch" checked={opened} aria-label="Confezione aperta"
          onChange={(e) => onToggleOpened(e.currentTarget.checked)} />
      </label>
      {opened && (
        <div class="opened-block scroll-target" ref={openedRef}>
          <div class="date-label purple">Scadenza a confezione aperta *</div>
          <label class={`expiry-box ${oSt ? "st-" + oSt : ""} ${errors && !openedSet ? "err" : ""}`}>
            <div class="circle"><span style={{ fontSize: "calc(22px * var(--ts, 1))" }}>📦</span></div>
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
              onChange={(e) => { const v = e.currentTarget.value; if (v) onOpened(fromIso(v)); }} />
          </label>
          {errors && !openedSet && <div class="field-err">Inserisci la scadenza a confezione aperta</div>}
          {(openedClamped || openedTooLate) && (
            <div class="small muted" style={{ margin: "6px 0 0 4px" }}>
              La scadenza a confezione aperta non può superare quella di etichetta{expirySet ? ` (${formatShort(form.expiryEpochDay)})` : ""}: vale la data di etichetta.
            </div>
          )}
          <div class="small muted bold" style={{ margin: "10px 0 6px 4px" }}>Contando da oggi:</div>
          <div class="row" style={{ flexWrap: "wrap", gap: 8 }}>
            {OPENED_OPTIONS.map(([l, f]) => <button class="chip" onClick={() => onOpened(f(todayEpochDay()))}>{l}</button>)}
          </div>
        </div>
      )}
      {onReminder && expirySet && (
        <button class="text-btn row" style={{ gap: 6, marginTop: 8 }} onClick={onReminder}>
          <Icon name="bell" size={18} />Aggiungi promemoria al Calendario
        </button>
      )}
    </section>
  );
}

/** Scheda del prodotto trovata con il codice a barre (Open Food Facts o archivio). */
export function FoundCard({ info, fromHistory, webUrl }: { info: ProductInfo; fromHistory?: boolean; webUrl: string }) {
  const [showIngr, setShowIngr] = useState(false);
  return (
    <div class="found">
      <div class="row" style={{ color: "var(--green)", fontWeight: 600, fontSize: "calc(14px * var(--ts, 1))" }}>
        <Icon name={fromHistory ? "history" : "check"} size={18} />
        <span class="grow">{fromHistory ? "Dati dal tuo archivio" : "Trovato su Open Food Facts"}</span>
        <a class="text-btn row" style={{ gap: 4, textDecoration: "none" }} href={webUrl} target="_blank" rel="noopener"><Icon name="web" size={16} />Web</a>
      </div>
      <div class="row" style={{ alignItems: "flex-start", marginTop: 6, gap: 12 }}>
        {info.imageUrl ? <img class="thumb" src={info.imageUrl} alt="" /> : <FoodIconTile icon={suggestIcon(info.name, info.description)} size={84} />}
        <div class="grow">
          <div class="bold">{info.name}</div>
          <div class="small muted">{[info.brand, info.packageSize].filter(Boolean).join(" · ")}</div>
          {info.description && info.description !== info.name && <div class="small" style={{ marginTop: 4 }}>{info.description}</div>}
          {info.nutriscore && <NutriScore grade={info.nutriscore} />}
        </div>
      </div>
      {info.ingredients && (
        <>
          <button class="text-btn row" style={{ gap: 2, paddingLeft: 0 }} onClick={() => setShowIngr(!showIngr)}>
            Ingredienti<Icon name={showIngr ? "collapse" : "expand"} />
          </button>
          {showIngr && <div class="small">{info.ingredients}</div>}
        </>
      )}
    </div>
  );
}
