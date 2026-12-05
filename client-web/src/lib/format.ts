// Formatting shared by server rendering and the browser. Dates use a fixed time zone so both
// sides print the same text.

export const TIME_ZONE = process.env.NEXT_PUBLIC_TIME_ZONE || "Africa/Algiers";

const MINUS = "\u2212";

function num(value: number, digits = 1) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(Math.abs(value));
}

/** −18.1 °C, 3.4 °C */
export function formatTemp(value: number) {
  return `${value < 0 ? MINUS : ""}${num(value)} °C`;
}

/** +8.2 °C, −18.1 °C (alerts and anomalies show the sign) */
export function formatTempSigned(value: number) {
  return `${value < 0 ? MINUS : "+"}${num(value)} °C`;
}

/** Axis tick: −16° */
export function formatTempTick(value: number) {
  return `${value < 0 ? MINUS : ""}${num(value)}°`;
}

/** "−20 to −16 °C" for negative rooms, "0–4 °C" for positive ones. */
export function formatTempRange(min: number, max: number) {
  if (min >= 0) return `${num(min)}–${num(max)} °C`;
  return `${min < 0 ? MINUS : ""}${num(min)} to ${max < 0 ? MINUS : ""}${num(max)} °C`;
}

export function formatPercentRange(min: number, max: number) {
  return `${num(min, 0)}–${num(max, 0)}%`;
}

export function formatKg(value: number) {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value)} kg`;
}

export function formatInt(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

/** 02 Dec 2026 */
export function formatDate(value: string | Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")} ${get("month")} ${get("year")}`;
}

/** 10:42 */
export function formatTime(value: string | Date) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIME_ZONE,
  }).format(new Date(value));
}

/** "just now", "4 min ago", "2 h ago" */
export function formatAgo(value: string | Date, now = Date.now()) {
  const minutes = Math.round((now - new Date(value).getTime()) / 60000);
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}
