"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, deleteApi, mutateApi } from "../../lib/api";

const states = new Set(["PLANNED", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"]);
const messagePath = (path: string, key: "error" | "message", value: string) => `${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`;
const apiMessage = (error: unknown) => error instanceof ApiError ? error.message : "No se pudo completar la operación.";

function commonInput(formData: FormData) {
  const nombre = String(formData.get("nombre") ?? "").trim();
  const descripcion = String(formData.get("descripcion") ?? "").trim();
  const estado = String(formData.get("estado") ?? "PLANNED");
  const fechaInicio = String(formData.get("fechaInicio") ?? "");
  const fechaFinEstimada = String(formData.get("fechaFinEstimada") ?? "");
  if (!nombre) return "El nombre del proyecto es obligatorio.";
  if (nombre.length > 160) return "El nombre no puede superar 160 caracteres.";
  if (!states.has(estado)) return "El estado seleccionado no es válido.";
  if (fechaInicio && fechaFinEstimada && fechaFinEstimada < fechaInicio) return "La fecha final no puede ser anterior a la fecha de inicio.";
  return { nombre, descripcion: descripcion || null, estado, fechaInicio: fechaInicio || null, fechaFinEstimada: fechaFinEstimada || null };
}

export async function createProject(formData: FormData) {
  const input = commonInput(formData);
  const clienteId = String(formData.get("clienteId") ?? "");
  const responsableId = String(formData.get("responsableId") ?? "");
  if (typeof input === "string") redirect(messagePath("/projects/new", "error", input));
  if (!clienteId || !responsableId) redirect(messagePath("/projects/new", "error", "Selecciona un cliente y un responsable principal."));
  let project: { id: string };
  try { project = await mutateApi<{ id: string }>("/projects", "POST", { ...input, clienteId, responsableId }); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath("/projects/new", "error", apiMessage(error))); throw error; }
  revalidatePath("/projects");
  redirect(messagePath(`/projects/${project.id}`, "message", "Proyecto creado correctamente."));
}

export async function updateProject(id: string, formData: FormData) {
  const input = commonInput(formData);
  if (typeof input === "string") redirect(messagePath(`/projects/${id}/edit`, "error", input));
  try { await mutateApi(`/projects/${encodeURIComponent(id)}`, "PATCH", input); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/projects/${id}/edit`, "error", apiMessage(error))); throw error; }
  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
  redirect(messagePath(`/projects/${id}`, "message", "Proyecto actualizado correctamente."));
}

export async function archiveProject(id: string) {
  try { await mutateApi(`/projects/${encodeURIComponent(id)}/archive`, "PATCH", {}); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/projects/${id}`, "error", apiMessage(error))); throw error; }
  revalidatePath("/projects");
  redirect(messagePath("/projects", "message", "Proyecto archivado correctamente."));
}

export async function addProjectMember(id: string, formData: FormData) {
  const usuarioId = String(formData.get("usuarioId") ?? "");
  if (!usuarioId) redirect(messagePath(`/projects/${id}`, "error", "Selecciona un integrante."));
  try { await mutateApi(`/projects/${encodeURIComponent(id)}/members`, "POST", { usuarioId }); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/projects/${id}`, "error", apiMessage(error))); throw error; }
  revalidatePath(`/projects/${id}`);
  redirect(messagePath(`/projects/${id}`, "message", "Integrante agregado al proyecto."));
}

export async function changeProjectResponsible(id: string, formData: FormData) {
  const usuarioId = String(formData.get("usuarioId") ?? "");
  if (!usuarioId) redirect(messagePath(`/projects/${id}`, "error", "Selecciona el responsable principal."));
  try { await mutateApi(`/projects/${encodeURIComponent(id)}/responsible`, "PATCH", { usuarioId }); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/projects/${id}`, "error", apiMessage(error))); throw error; }
  revalidatePath(`/projects/${id}`);
  redirect(messagePath(`/projects/${id}`, "message", "Responsable principal actualizado."));
}

export async function removeProjectMember(id: string, userId: string) {
  try { await deleteApi(`/projects/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/projects/${id}`, "error", apiMessage(error))); throw error; }
  revalidatePath(`/projects/${id}`);
  redirect(messagePath(`/projects/${id}`, "message", "Integrante retirado del proyecto."));
}

export async function moveKanbanTask(projectId: string, taskId: string, formData: FormData) {
  const estado = String(formData.get("estado") ?? "");
  const ordenKanban = Number(formData.get("ordenKanban") ?? 0);
  try { await mutateApi(`/tasks/${encodeURIComponent(taskId)}`, "PATCH", { estado, ordenKanban: Number.isInteger(ordenKanban) && ordenKanban >= 0 ? ordenKanban : 0 }); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/projects/${projectId}?tab=kanban`, "error", apiMessage(error))); throw error; }
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/tasks");
  redirect(messagePath(`/projects/${projectId}?tab=kanban`, "message", "Movimiento guardado en el tablero."));
}

export async function updateGanttDates(projectId:string,taskId:string,formData:FormData){const fechaInicio=String(formData.get("fechaInicio")??"");const fechaFinEstimada=String(formData.get("fechaFinEstimada")??"");if(fechaInicio&&fechaFinEstimada&&fechaFinEstimada<fechaInicio)redirect(messagePath(`/projects/${projectId}?tab=gantt`,"error","La fecha final no puede ser anterior al inicio."));try{await mutateApi(`/tasks/${encodeURIComponent(taskId)}`,"PATCH",{fechaInicio:fechaInicio||null,fechaFinEstimada:fechaFinEstimada||null});}catch(error){if(error instanceof ApiError)redirect(messagePath(`/projects/${projectId}?tab=gantt`,"error",apiMessage(error)));throw error;}revalidatePath(`/projects/${projectId}`);revalidatePath(`/tasks/${taskId}`);redirect(messagePath(`/projects/${projectId}?tab=gantt`,"message","Fechas actualizadas y sincronizadas con la tarea."));}

