/** Reglas mínimas del intercambio de reuniones aprobado. P-06 puede ampliar estados, pero
 * una alternativa nunca se confirma sin aceptación explícita del cliente. */
export type MeetingDecision = "ACCEPT" | "REJECT" | "COUNTER";
export type MeetingState = "PROPOSED" | "COUNTERPROPOSED" | "CONFIRMED" | "REJECTED";

export function meetingInterval(inicio: string, fin: string) {
  // Requerir zona horaria explícita para evitar desfases entre Android, API y web.
  const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/i;
  if (!iso.test(inicio) || !iso.test(fin)) throw new Error("Indica fecha/hora con zona horaria (ISO 8601)");
  for (const value of [inicio, fin]) {
    const parts = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
    if (!parts) throw new Error("Fecha de reunión inválida");
    const [year, month, day, hour, minute, second] = parts.slice(1).map(Number);
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (month < 1 || month > 12 || day < 1 || day > days || hour > 23 || minute > 59 || (second ?? 0) > 59)
      throw new Error("Fecha de reunión inválida");
  }
  const start = new Date(inicio), end = new Date(fin);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start)
    throw new Error("La hora final debe ser posterior a la inicial");
  return { start, end };
}

export function meetingNextState(current: MeetingState, action: MeetingDecision | "ACCEPT_ALTERNATIVE"): MeetingState {
  if (action === "ACCEPT_ALTERNATIVE" && current === "COUNTERPROPOSED") return "CONFIRMED";
  if (current === "PROPOSED") {
    if (action === "ACCEPT") return "CONFIRMED";
    if (action === "REJECT") return "REJECTED";
    if (action === "COUNTER") return "COUNTERPROPOSED";
  }
  throw new Error("La reunión ya fue respondida o la acción no corresponde a su estado");
}
