/** Date come "giorni dall'epoch" (stesso formato dell'app Android: LocalDate.toEpochDay). */
const DAY = 86_400_000;

export const epochDayOf = (y: number, m: number, d: number) => Math.round(Date.UTC(y, m - 1, d) / DAY);
export const todayEpochDay = () => { const n = new Date(); return epochDayOf(n.getFullYear(), n.getMonth() + 1, n.getDate()); };
export const epochDayOfMillis = (ms: number) => { const n = new Date(ms); return epochDayOf(n.getFullYear(), n.getMonth() + 1, n.getDate()); };
export const toUtcDate = (ed: number) => new Date(ed * DAY);
export const isValidDate = (y: number, m: number, d: number) => {
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
};
export const endOfMonth = (y: number, m: number) => epochDayOf(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate());
export const addDays = (ed: number, n: number) => ed + n;
export function addMonths(ed: number, n: number) {
  const d = toUtcDate(ed);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n, day = d.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Math.round(Date.UTC(y, m, Math.min(day, last)) / DAY);
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", ...opts });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const formatShort = (ed: number) => fmt({ day: "numeric", month: "short", year: "numeric" }).format(toUtcDate(ed));
export const formatLong = (ed: number) => cap(fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(toUtcDate(ed)));
export const formatHeader = () => cap(new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long" }).format(new Date()));
export const toIso = (ed: number) => toUtcDate(ed).toISOString().slice(0, 10);
export const fromIso = (s: string) => { const [y, m, d] = s.split("-").map(Number); return epochDayOf(y, m, d); };

export function daysLabel(days: number) {
  if (days < -1) return `Scaduto da ${-days} giorni`;
  if (days === -1) return "Scaduto ieri";
  if (days === 0) return "Scade oggi";
  if (days === 1) return "Scade domani";
  return `Scade tra ${days} giorni`;
}

export type Status = "expired" | "today" | "soon" | "twoweeks" | "ok";
export function statusOf(days: number, lead: number): Status {
  if (days < 0) return "expired";
  if (days === 0) return "today";
  if (days <= lead) return "soon";
  if (days <= 14) return "twoweeks";
  return "ok";
}
