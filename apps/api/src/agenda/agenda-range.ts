/** Inclusive UTC bounds for date-only agenda queries. */
export function endOfAgendaDay(dayStart: Date): Date {
  return new Date(dayStart.getTime() + 86_400_000 - 1);
}
