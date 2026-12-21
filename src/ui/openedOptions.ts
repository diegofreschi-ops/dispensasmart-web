import { addDays, addMonths } from "../lib/dates";

/** Scelte rapide per la scadenza a confezione aperta, contando da oggi. */
export const OPENED_OPTIONS: [string, (t: number) => number][] = [
  ["+1 giorno", (t) => addDays(t, 1)], ["+2 giorni", (t) => addDays(t, 2)], ["+3 giorni", (t) => addDays(t, 3)],
  ["+1 settimana", (t) => addDays(t, 7)], ["+2 settimane", (t) => addDays(t, 14)], ["+1 mese", (t) => addMonths(t, 1)],
];
