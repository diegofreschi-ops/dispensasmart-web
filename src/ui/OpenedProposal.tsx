import { useState } from "preact/hooks";
import { daysLabel, formatShort, todayEpochDay } from "../lib/dates";
import { Dialog } from "./common";
import { OPENED_OPTIONS } from "./openedOptions";

/** All'apertura: propone la scadenza a confezione aperta contando da oggi (di default una settimana). */
export function OpenedProposal({ label, onAccept, onLater }: { label: number | null; onAccept: (d: number) => void; onLater: () => void }) {
  const t = todayEpochDay();
  const [chosen, setChosen] = useState(OPENED_OPTIONS[3][1](t));
  const tooLate = label !== null && chosen > label;
  const result = tooLate ? label! : chosen;
  return (
    <Dialog onClose={onLater}>
      <div style={{ textAlign: "center", fontSize: 30 }}>📦</div>
      <h2 style={{ textAlign: "center" }}>Scadenza a confezione aperta</h2>
      <div class="muted">Una volta aperto, entro quando va consumato? La data si calcola da oggi, {formatShort(t)}.</div>
      <div class="row" style={{ flexWrap: "wrap", gap: 8, margin: "14px 0 12px" }}>
        {OPENED_OPTIONS.map(([l, f]) => { const d = f(t); return <button class={"chip" + (d === chosen ? " on purple" : "")} onClick={() => setChosen(d)}>{l}</button>; })}
      </div>
      <div class="opened-result">
        <div class="grow"><div class="tiny muted bold">Scadenza a confezione aperta</div><div class="bold" style={{ fontSize: 18 }}>{formatShort(result)}</div></div>
        <div class="small bold">{daysLabel(result - t)}</div>
      </div>
      {label !== null && (
        <div class="small muted" style={{ marginTop: 10 }}>
          {tooLate ? `Supera la scadenza di etichetta (${formatShort(label)}): verrà usata la data di etichetta.` : `Scadenza di etichetta: ${formatShort(label)}`}
        </div>
      )}
      <div class="actions">
        <button class="text-btn" onClick={onLater}>Scegli dopo</button>
        <button class="text-btn" style={{ fontWeight: 800 }} onClick={() => onAccept(result)}>Imposta</button>
      </div>
    </Dialog>
  );
}
