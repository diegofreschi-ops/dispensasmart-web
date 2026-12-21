import { toUtcDate } from "./dates";
import { iconOf, iconText } from "./foodIcons";
import { effectiveExpiry, type Product } from "./model";

/**
 * Su iPhone una web app non può programmare notifiche locali: in alternativa si esportano le scadenze
 * nel Calendario, con un avviso alle 9:00 "lead" giorni prima della scadenza.
 */
const d8 = (ed: number) => toUtcDate(ed).toISOString().slice(0, 10).replace(/-/g, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (m) => "\\" + m).replace(/\n/g, "\\n");

export function buildIcs(products: Product[], lead: number): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const trigger = lead <= 0 ? "-PT15H" : `-P${lead}DT15H`; // evento di tutto il giorno: 15h prima della mezzanotte = 9:00 del giorno precedente
  const events = products.map((p) => [
    "BEGIN:VEVENT",
    `UID:${p.id}@dispensasmart`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${d8(effectiveExpiry(p))}`,
    `DTEND;VALUE=DATE:${d8(effectiveExpiry(p) + 1)}`,
    `SUMMARY:${esc(`${iconText(iconOf(p))} Scade: ${p.name}`)}`,
    `DESCRIPTION:${esc([p.brand, p.packageSize, p.quantity > 1 ? `× ${p.quantity}` : ""].filter(Boolean).join(" · ") || "Dispensa Smart")}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(`${p.name} sta per scadere`)}`, `TRIGGER:${trigger}`, "END:VALARM",
    "END:VEVENT",
  ].join("\r\n"));
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dispensa Smart//IT", "CALSCALE:GREGORIAN", ...events, "END:VCALENDAR"].join("\r\n");
}

export function openIcs(products: Product[], lead: number) {
  const ics = buildIcs(products, lead);
  // Safari su iPhone apre i file .ics proponendo "Aggiungi tutti" al Calendario
  const url = "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);
  window.location.href = url;
}
