export function previewItems<T>(items: readonly T[], limit = 3): T[] {
  return items.slice(0, Math.max(0, limit));
}

export function hasMoreItems(total: number, visible: number): boolean {
  return total > visible;
}

const actionLabels: Record<string, string> = {
  ACCEPT_MEETING_ALTERNATIVE: "Aceptó la alternativa de reunión",
  ACTIVATE_CLIENT_ACCOUNT: "Activó una cuenta cliente",
  ADD_COLLABORATOR: "Agregó un colaborador",
  ADD_DEPENDENCY: "Agregó una dependencia",
  COMMENT_CLIENT_REQUEST: "Comentó una solicitud de cliente",
  COMMENT_REQUEST: "Comentó una solicitud",
  CONFIRM_DELIVERABLE_APPROVAL: "Confirmó la aprobación de un entregable",
  CREATE: "Creó el registro",
  CREATE_CHECKLIST_ITEM: "Creó un elemento de checklist",
  CREATE_CLIENT_REQUEST: "Creó una solicitud de cliente",
  CREATE_CONTACT: "Registró un contacto",
  CREATE_DELIVERABLE: "Creó un entregable",
  CREATE_INVITATION: "Creó una invitación",
  CREATE_NOTE: "Registró una observación",
  CREATE_USER: "Creó un usuario",
  KANBAN_MOVE: "Movió una tarea en Kanban",
  PROPOSE_CLIENT_MEETING: "Propuso una reunión con cliente",
  PUBLISH_DELIVERABLE_CLIENT: "Publicó un entregable para el cliente",
  PUBLISH_DELIVERABLE_VERSION: "Publicó una versión de entregable",
  REMOVE_COLLABORATOR: "Quitó un colaborador",
  REMOVE_DEPENDENCY: "Quitó una dependencia",
  RESET_CLIENT_PASSWORD: "Restableció una contraseña de cliente",
  RESET_PASSWORD: "Restableció una contraseña",
  RESPOND_MEETING: "Respondió una propuesta de reunión",
  REVIEW_CLIENT_DELIVERABLE: "Revisó un entregable de cliente",
  REVOKE_INVITATION: "Revocó una invitación",
  STATUS: "Cambió el estado",
  STATUS_CONTACT: "Cambió el estado de un contacto",
  UPDATE: "Actualizó el registro",
  UPDATE_CHECKLIST_ITEM: "Actualizó un elemento de checklist",
  UPDATE_CONTACT: "Actualizó un contacto",
  UPDATE_NOTE: "Actualizó una observación",
  UPDATE_REQUEST: "Actualizó una solicitud",
  UPDATE_USER: "Actualizó un usuario",
  UPLOAD_CLIENT_FILE: "Subió un archivo privado de cliente",
  UPLOAD_TASK_EVIDENCE: "Subió una evidencia de tarea",
};

export function readableAction(action: string): string {
  if (actionLabels[action]) return actionLabels[action];
  const words = action.toLowerCase().replaceAll("_", " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "Actualizó un registro";
}

export function entityHref(entityType: string, entityId: string): string | null {
  const type = entityType.toLowerCase();
  if (type.includes("cliente")) return `/clients/${encodeURIComponent(entityId)}`;
  if (type.includes("proyecto")) return `/projects/${encodeURIComponent(entityId)}`;
  if (type.includes("tarea")) return `/tasks/${encodeURIComponent(entityId)}`;
  if (type.includes("solicitud")) return `/requests/${encodeURIComponent(entityId)}`;
  if (type.includes("entregable")) return `/deliverables/${encodeURIComponent(entityId)}`;
  if (type.includes("reunion") || type.includes("reunión")) return "/meetings";
  if (type.includes("evento")) return "/agenda";
  if (type.includes("usuario")) return "/users";
  return null;
}
