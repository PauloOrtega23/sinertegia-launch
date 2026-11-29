/** Reglas de formulario puras; las autorizaciones y la integridad se verifican en NestJS. */
const priorities = new Set(["LOW", "MEDIUM", "HIGH", "URGENT"]);

export function taskContentInput(formData: FormData) {
  const titulo = String(formData.get("titulo") ?? "").trim();
  const descripcion = String(formData.get("descripcion") ?? "").trim();
  const prioridad = String(formData.get("prioridad") ?? "");
  if (!titulo || titulo.length > 160) return { error: "El título debe tener entre 1 y 160 caracteres." } as const;
  if (descripcion.length > 5000) return { error: "La descripción no puede superar 5000 caracteres." } as const;
  if (!priorities.has(prioridad)) return { error: "La prioridad seleccionada no es válida." } as const;
  return { value: { titulo, descripcion: descripcion || null, prioridad } } as const;
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function taskScheduleInput(formData: FormData) {
  const fechaInicio = String(formData.get("fechaInicio") ?? "");
  const fechaFinEstimada = String(formData.get("fechaFinEstimada") ?? "");
  const fechaLimite = String(formData.get("fechaLimite") ?? "");
  if ([fechaInicio, fechaFinEstimada, fechaLimite].some(value => value && !validDate(value))) {
    return { error: "Las fechas deben ser fechas válidas en formato AAAA-MM-DD." } as const;
  }
  if (fechaInicio && fechaFinEstimada && fechaFinEstimada < fechaInicio) {
    return { error: "La fecha final no puede ser anterior al inicio." } as const;
  }
  return { value: { fechaInicio: fechaInicio || null, fechaFinEstimada: fechaFinEstimada || null, fechaLimite: fechaLimite || null } } as const;
}
