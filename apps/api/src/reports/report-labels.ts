const projectStatusLabels: Readonly<Record<string, string>> = {
  DRAFT: "Borrador",
  PLANNED: "Planeado",
  ACTIVE: "En progreso",
  ON_HOLD: "Pausado",
  COMPLETED: "Finalizado",
  CANCELLED: "Cancelado",
};

const taskStatusLabels: Readonly<Record<string, string>> = {
  PENDING: "Pendiente",
  ASSIGNED: "Asignada",
  IN_PROGRESS: "En proceso",
  PAUSED: "Pausada",
  IN_REVIEW: "En revisión",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
  LEGACY_BLOCKED: "Bloqueada (legado)",
};

const requestStatusLabels: Readonly<Record<string, string>> = {
  PENDING: "Pendiente",
  IN_PROGRESS: "En proceso",
  ATTENDED: "Atendida",
  CANCELLED: "Cancelada",
  OPEN: "Abierta (legado)",
  IN_REVIEW: "En revisión (legado)",
};

const label = (labels: Readonly<Record<string, string>>, status: string) => labels[status] ?? status;

export const projectStatusLabel = (status: string) => label(projectStatusLabels, status);
export const taskStatusLabel = (status: string) => label(taskStatusLabels, status);
export const requestStatusLabel = (status: string) => label(requestStatusLabels, status);
