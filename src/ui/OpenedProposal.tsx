import { useState } from "preact/hooks";
import { addDays, addMonths, daysLabel, formatShort, todayEpochDay } from "../lib/dates";
import { Dialog } from "./common";

/** Proposta di nuova scadenza dopo l'apertura: di default una settimana da oggi. */
export function OpenedProposal({ current, onAccept, onKeep }: { current: number | null; onAccept: (d: number) => void; onKeep: () => void }) {
  const t = todayEpochDay();
  const options: [string, number][] = [["+1 giorno", addDays(t, 1)], ["+2 giorni", addDays(t, 2)], ["+3 giorni", addDays(t, 3)],
    ["+1 settimana", addDays(t, 7)], ["+2 settimane", addDays(t, 14)], ["+1 mese", addMonths(t, 1)]];
  const [chosen, setChosen] = useState(addDays(t, 7));
  return (
    <Dialog onClose={onKeep}>
      <div style={{ textAlign: "center", fontSize: 30 }}>📦</div>
      <h2 style={{ textAlign: "center" }}>Confezione aperta</h2>
      <div class="muted">Una volta aperto, il prodotto può durare meno. Vuoi cambiare la data di scadenza?</div>
      <div class="row" style={{ margin: "14px 0 12px" }}>
        <div class="grow"><div class="tiny muted bold">Attuale</div><div class="bold">{current !== null ? formatShort(current) : "non impostata"}</div></div>
        <div style={{ fontSize: 20 }}>→</div>
        <div class="grow" style={{ textAlign: "right" }}><div class="tiny muted bold">Proposta</div><div class="bold" style={{ color: "var(--green)" }}>{formatShort(chosen)}</div>
          <div class="tiny bold" style={{ color: "var(--green)" }}>{daysLabel(chosen - t)}</div></div>
      </div>
      <div class="small muted bold" style={{ marginBottom: 8 }}>Nuova scadenza contando da oggi, {formatShort(t)}:</div>
      <div class="row" style={{ flexWrap: "wrap", gap: 8 }}>
        {options.map(([l, d]) => <button class={"chip" + (d === chosen ? " on" : "")} onClick={() => setChosen(d)}>{l}</button>)}
      </div>
      {current !== null && chosen > current && (
        <div class="small" style={{ color: "var(--coral)", marginTop: 10 }}>Attenzione: la data proposta è successiva alla scadenza attuale.</div>
      )}
      <div class="actions">
        <button class="text-btn" onClick={onKeep}>Mantieni attuale</button>
        <button class="text-btn" onClick={() => onAccept(chosen)}>Accetta</button>
      </div>
    </Dialog>
  );
}
