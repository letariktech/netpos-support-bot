export function esc(s: string | null | undefined): string {
  return (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export const ticketNo = (id: number) => `NP-${id}`;

/** D1 datetime('now') strings are UTC "YYYY-MM-DD HH:MM:SS" */
export function parseDb(s: string): number {
  return Date.parse(s.replace(" ", "T") + "Z");
}
export function nowDb(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

const ADDIS_OFFSET_MS = 3 * 3600_000; // Africa/Addis_Ababa, UTC+3, no DST
const OPEN_HOUR = 8;
const CLOSE_HOUR = 19;

/** Monday–Saturday, 08:00–19:00 Addis Ababa time */
export function isWorkingTime(ms: number): boolean {
  const d = new Date(ms + ADDIS_OFFSET_MS);
  const day = d.getUTCDay(); // 0 = Sunday
  const h = d.getUTCHours();
  return day !== 0 && h >= OPEN_HOUR && h < CLOSE_HOUR;
}

/** Minutes of working time between two instants (5-minute resolution is enough for SLA checks) */
export function workingMinutesBetween(fromMs: number, toMs: number): number {
  let mins = 0;
  const step = 5 * 60_000;
  for (let m = fromMs; m < toMs; m += step) if (isWorkingTime(m)) mins += 5;
  return mins;
}

/** Monday of the current week in Addis time, YYYY-MM-DD */
export function weekStart(ms: number): string {
  const d = new Date(ms + ADDIS_OFFSET_MS);
  const day = d.getUTCDay();
  const diff = (day + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diff);
  return d.toISOString().slice(0, 10);
}

export function adminIds(raw: string): number[] {
  return raw
    .split(",")
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isInteger(x) && x > 0);
}

export function personLink(id: number, name: string): string {
  return `<a href="tg://user?id=${id}">${esc(name)}</a>`;
}
