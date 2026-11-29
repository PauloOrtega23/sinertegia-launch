export const taskPriorities = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export type TaskCreateValues = {
  proyectoId: string;
  parentId: string;
  titulo: string;
  descripcion: string;
  responsableId: string;
  colaboradorIds: string[];
  prioridad: string;
  fechaInicio: string;
  fechaFinEstimada: string;
  fechaLimite: string;
};

export type TaskCreateFieldErrors = Partial<Record<
  "proyectoId" | "titulo" | "descripcion" | "prioridad" | "fechaInicio" | "fechaFinEstimada" | "fechaLimite",
  string
>>;

export type TaskCreateState = {
  status: "idle" | "error";
  message: string;
  fieldErrors: TaskCreateFieldErrors;
  values: TaskCreateValues | null;
};

export type TaskCreateAction = (previousState: TaskCreateState, formData: FormData) => Promise<TaskCreateState>;

export type TaskCreatePayload = {
  proyectoId: string;
  parentId?: string;
  titulo: string;
  descripcion: string | null;
  responsableId: string | null;
  colaboradorIds: string[];
  prioridad: string;
  fechaInicio: string | null;
  fechaFinEstimada: string | null;
  fechaLimite: string | null;
};

export type TaskCreateSubmissionResult =
  | { ok: true; task: { id: string }; values: TaskCreateValues }
  | { ok: false; state: TaskCreateState };

export const initialTaskCreateState: TaskCreateState = {
  status: "idle",
  message: "",
  fieldErrors: {},
  values: null,
};

const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export function readTaskCreateValues(formData: FormData): TaskCreateValues {
  const responsableId = String(formData.get("responsableId") ?? "");
  const colaboradorIds = [...new Set(formData.getAll("colaboradorIds").map(String).filter(Boolean))]
    .filter((id) => id !== responsableId);
  return {
    proyectoId: String(formData.get("proyectoId") ?? ""),
    parentId: String(formData.get("parentId") ?? ""),
    titulo: String(formData.get("titulo") ?? ""),
    descripcion: String(formData.get("descripcion") ?? ""),
    responsableId,
    colaboradorIds,
    prioridad: String(formData.get("prioridad") ?? "MEDIUM"),
    fechaInicio: String(formData.get("fechaInicio") ?? ""),
    fechaFinEstimada: String(formData.get("fechaFinEstimada") ?? ""),
    fechaLimite: String(formData.get("fechaLimite") ?? ""),
  };
}

export function validateTaskCreateDates(
  fechaInicio: string,
  fechaFinEstimada: string,
  fechaLimite = "",
): TaskCreateFieldErrors {
  const errors: TaskCreateFieldErrors = {};
  if (fechaInicio && !validDate(fechaInicio)) errors.fechaInicio = "Ingresa una fecha de inicio válida.";
  if (fechaFinEstimada && !validDate(fechaFinEstimada)) errors.fechaFinEstimada = "Ingresa una fecha final válida.";
  if (fechaLimite && !validDate(fechaLimite)) errors.fechaLimite = "Ingresa una fecha límite válida.";
  if (!errors.fechaInicio && !errors.fechaFinEstimada && fechaInicio && fechaFinEstimada && fechaFinEstimada < fechaInicio) {
    errors.fechaFinEstimada = "La fecha final no puede ser anterior a la fecha de inicio.";
  }
  return errors;
}

export function validateTaskCreateValues(values: TaskCreateValues): TaskCreateFieldErrors {
  const errors = validateTaskCreateDates(values.fechaInicio, values.fechaFinEstimada, values.fechaLimite);
  if (!values.proyectoId) errors.proyectoId = "Selecciona un proyecto válido.";
  if (!values.titulo.trim() || values.titulo.trim().length > 160) errors.titulo = "El título debe tener entre 1 y 160 caracteres.";
  if (values.descripcion.trim().length > 5000) errors.descripcion = "La descripción no puede superar 5000 caracteres.";
  if (!taskPriorities.includes(values.prioridad as (typeof taskPriorities)[number])) errors.prioridad = "Selecciona una prioridad válida.";
  return errors;
}

export function taskCreateErrorState(
  values: TaskCreateValues,
  message: string,
  fieldErrors: TaskCreateFieldErrors = {},
): TaskCreateState {
  return { status: "error", message, fieldErrors, values };
}

export async function submitTaskCreateInput(
  formData: FormData,
  create: (payload: TaskCreatePayload) => Promise<{ id: string }>,
  errorMessage: (error: unknown) => string | null,
): Promise<TaskCreateSubmissionResult> {
  const values = readTaskCreateValues(formData);
  const fieldErrors = validateTaskCreateValues(values);
  if (Object.keys(fieldErrors).length) {
    return {
      ok: false,
      state: taskCreateErrorState(values, "Revisa los campos indicados antes de guardar la tarea.", fieldErrors),
    };
  }
  const payload: TaskCreatePayload = {
    proyectoId: values.proyectoId,
    ...(values.parentId ? { parentId: values.parentId } : {}),
    titulo: values.titulo.trim(),
    descripcion: values.descripcion.trim() || null,
    responsableId: values.responsableId || null,
    colaboradorIds: values.colaboradorIds,
    prioridad: values.prioridad,
    fechaInicio: values.fechaInicio || null,
    fechaFinEstimada: values.fechaFinEstimada || null,
    fechaLimite: values.fechaLimite || null,
  };
  try {
    return { ok: true, task: await create(payload), values };
  } catch (error) {
    const message = errorMessage(error);
    if (message === null) throw error;
    return { ok: false, state: taskCreateErrorState(values, message) };
  }
}
