import type { Ref } from "preact";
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
  const [showIngr, setShowIngr] = useState(false);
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
      {lk.kind === "found" && (
        <div class="found">
          <div class="row" style={{ color: "var(--green)", fontWeight: 600, fontSize: 14 }}>
            <Icon name={lk.fromHistory ? "history" : "check"} size={18} />
            <span class="grow">{lk.fromHistory ? "Dati dal tuo archivio" : "Trovato su Open Food Facts"}</span>
            <a class="text-btn row" style={{ gap: 4, textDecoration: "none" }} href={webSearchUrl(barcode, name)} target="_blank" rel="noopener"><Icon name="web" size={16} />Web</a>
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
