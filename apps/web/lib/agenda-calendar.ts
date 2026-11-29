/** Calendar navigation is independent of the browser's local timezone. */
export type AgendaView = "month" | "week" | "day" | "list";
export type AgendaCategory = "all" | "projects" | "tasks" | "events";

const dayMilliseconds = 86_400_000;
const mexicanTimeZone = "America/Mexico_City";

export function isValidDay(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function todayInMexico(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: mexicanTimeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
}

function utcDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export function addDays(day: string, days: number): string {
  return new Date(utcDate(day).getTime() + days * dayMilliseconds).toISOString().slice(0, 10);
}

export function monthStart(day: string): string { return `${day.slice(0, 7)}-01`; }
export function weekStart(day: string): string {
  const weekday = utcDate(day).getUTCDay();
  return addDays(day, -(weekday === 0 ? 6 : weekday - 1));
}

export function calendarDays(view: Exclude<AgendaView, "list">, day: string): string[] {
  if (view === "day") return [day];
  const first = view === "week" ? weekStart(day) : weekStart(monthStart(day));
  const length = view === "week" ? 7 : 42;
  return Array.from({ length }, (_, index) => addDays(first, index));
}

export function visibleRange(view: AgendaView, day: string): { from: string; to: string } {
  if (view === "list") {
    const start = monthStart(day);
    const end = addDays(addMonths(start, 2), -1);
    return { from: start, to: end };
  }
  const days = calendarDays(view, day);
  // Events are displayed in Mexico City local time, so include an extra UTC
  // day on each side before assigning items to calendar dates.
  return { from: addDays(days[0], -1), to: addDays(days[days.length - 1], 1) };
}

export function addMonths(day: string, count: number): string {
  const first = utcDate(monthStart(day));
  first.setUTCMonth(first.getUTCMonth() + count);
  const monthDays = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return `${first.toISOString().slice(0, 7)}-${String(Math.min(Number(day.slice(-2)), monthDays)).padStart(2, "0")}`;
}

export function navigateCalendar(view: AgendaView, day: string, direction: -1 | 1): string {
  if (view === "month" || view === "list") return addMonths(day, direction);
  return addDays(day, view === "week" ? direction * 7 : direction);
}

/** Event timestamps are instants; project/task deadlines are calendar dates. */
export function itemCalendarDate(item: { type: "PROJECT" | "TASK" | "EVENT"; start: string }): string {
  if (item.type !== "EVENT") return item.start.slice(0, 10);
  const date = new Date(item.start);
  return Number.isNaN(date.getTime()) ? "" : todayInMexico(date);
}

export function formatCalendarTitle(view: AgendaView, day: string): string {
  const format = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("es-MX", { ...options, timeZone: "UTC" }).format(utcDate(value));
  if (view === "month") return format(day, { month: "long", year: "numeric" });
  if (view === "day") return format(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  if (view === "list") return "Próximas actividades";
  return `${format(weekStart(day), { day: "numeric", month: "short" })} – ${format(addDays(weekStart(day), 6), { day: "numeric", month: "short", year: "numeric" })}`;
}

/** Multi-day events appear on every local calendar day they occupy. End is exclusive. */
export function itemOccursOnDay(item: {
  type: "PROJECT" | "TASK" | "EVENT"; start: string; end?: string | null;
}, day: string): boolean {
  const start = itemCalendarDate(item);
  if (item.type !== "EVENT" || !item.end) return start === day;
  const startInstant = new Date(item.start).getTime();
  const endInstant = new Date(item.end).getTime();
  if (!Number.isFinite(startInstant) || !Number.isFinite(endInstant) || endInstant <= startInstant) return start === day;
  const lastDay = todayInMexico(new Date(endInstant - 1));
  return day >= start && day <= lastDay;
}
