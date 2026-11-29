export const projectStatusLabels: Readonly<Record<string, string>> = {
  DRAFT: "Borrador",
  PLANNED: "Planeado",
  ACTIVE: "En progreso",
  ON_HOLD: "Pausado",
  COMPLETED: "Finalizado",
  CANCELLED: "Cancelado",
};

export const editableProjectStatuses = ["PLANNED", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"] as const;

export const taskStatusLabels: Readonly<Record<string, string>> = {
  PENDING: "Pendiente",
  ASSIGNED: "Asignada",
  IN_PROGRESS: "En proceso",
  PAUSED: "Pausada",
  IN_REVIEW: "En revisión",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
  LEGACY_BLOCKED: "Bloqueada (legado)",
};

export const kanbanTaskStatuses = ["PENDING", "ASSIGNED", "IN_PROGRESS", "PAUSED", "IN_REVIEW", "COMPLETED", "CANCELLED"] as const;

export const requestStatusLabels: Readonly<Record<string, string>> = {
  PENDING: "Pendiente",
  IN_PROGRESS: "En proceso",
  ATTENDED: "Atendida",
  CANCELLED: "Cancelada",
  OPEN: "Abierta (legado)",
  IN_REVIEW: "En revisión (legado)",
};

export const requestWorkflowStatuses = ["PENDING", "IN_PROGRESS", "ATTENDED", "CANCELLED"] as const;
