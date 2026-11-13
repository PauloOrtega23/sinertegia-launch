
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, mutateApi } from "../../lib/api";

const messagePath=(path:string,key:"error"|"message",value:string)=>`${path}${path.includes("?")?"&":"?"}${key}=${encodeURIComponent(value)}`;
const apiMessage=(error:unknown)=>error instanceof ApiError?error.message:"No se pudo completar la operación.";

export async function createTask(formData:FormData){
  const proyectoId=String(formData.get("proyectoId")??"");
  const parentId=String(formData.get("parentId")??"");
  const titulo=String(formData.get("titulo")??"").trim();
  const descripcion=String(formData.get("descripcion")??"").trim();
  const responsableId=String(formData.get("responsableId")??"");
  const prioridad=String(formData.get("prioridad")??"MEDIUM");
  const fechaInicio=String(formData.get("fechaInicio")??"");
  const fechaFinEstimada=String(formData.get("fechaFinEstimada")??"");
  const fechaLimite=String(formData.get("fechaLimite")??"");
  const colaboradorIds=formData.getAll("colaboradorIds").map(String).filter(Boolean);
  const createUrl=`/tasks/new?projectId=${encodeURIComponent(proyectoId)}${parentId?`&parentId=${encodeURIComponent(parentId)}`:""}`;
  if(!proyectoId||!titulo)redirect(messagePath(createUrl,"error","Proyecto y título son obligatorios."));
  if(fechaInicio&&fechaFinEstimada&&fechaFinEstimada<fechaInicio)redirect(messagePath(createUrl,"error","La fecha final no puede ser anterior al inicio."));
  let task:{id:string};
  try{task=await mutateApi<{id:string}>("/tasks","POST",{proyectoId,...(parentId?{parentId}:{}),titulo,descripcion:descripcion||null,responsableId:responsableId||null,colaboradorIds,prioridad,fechaInicio:fechaInicio||null,fechaFinEstimada:fechaFinEstimada||null,fechaLimite:fechaLimite||null});}
  catch(error){if(error instanceof ApiError)redirect(messagePath(createUrl,"error",apiMessage(error)));throw error;}
  revalidatePath("/tasks"); revalidatePath(`/projects/${proyectoId}`);redirect(messagePath(`/tasks/${task.id}`,"message","Tarea creada correctamente. Puedes añadir subtareas, checklist o dependencias desde Editar tarea."));
}

export async function updateTaskState(id:string,formData:FormData){
  const estado=String(formData.get("estado")??"");
  try{await mutateApi(`/tasks/${encodeURIComponent(id)}`,"PATCH",{estado});}
  catch(error){if(error instanceof ApiError)redirect(messagePath(`/tasks/${id}`,"error",apiMessage(error)));throw error;}
  revalidatePath("/tasks");revalidatePath(`/tasks/${id}`);redirect(messagePath(`/tasks/${id}`,"message","Estado actualizado."));
}

export async function createTaskComment(id:string,formData:FormData){
  const contenido=String(formData.get("contenido")??"").trim();
  if(!contenido)redirect(messagePath(`/tasks/${id}`,"error","El comentario no puede estar vacío."));
  try{await mutateApi(`/tasks/${encodeURIComponent(id)}/comments`,"POST",{contenido});}
  catch(error){if(error instanceof ApiError)redirect(messagePath(`/tasks/${id}`,"error",apiMessage(error)));throw error;}
  revalidatePath(`/tasks/${id}`);redirect(messagePath(`/tasks/${id}`,"message","Comentario registrado."));
}

export async function createChecklistItem(id:string,formData:FormData){
  const contenido=String(formData.get("contenido")??"").trim();
  if(!contenido)redirect(messagePath(`/tasks/${id}`,"error","El elemento de checklist no puede estar vacío."));
  try{await mutateApi(`/tasks/${encodeURIComponent(id)}/checklist`,"POST",{contenido});}
  catch(error){if(error instanceof ApiError)redirect(messagePath(`/tasks/${id}`,"error",apiMessage(error)));throw error;}
  revalidatePath(`/tasks/${id}`);redirect(messagePath(`/tasks/${id}`,"message","Elemento agregado."));
}

export async function toggleChecklistItem(taskId:string,itemId:string,completado:boolean){
  try{await mutateApi(`/tasks/${encodeURIComponent(taskId)}/checklist/${encodeURIComponent(itemId)}`,"PATCH",{completado});}
  catch(error){if(error instanceof ApiError)redirect(messagePath(`/tasks/${taskId}`,"error",apiMessage(error)));throw error;}
  revalidatePath(`/tasks/${taskId}`);redirect(`/tasks/${taskId}`);
}

export async function uploadTaskEvidence(id:string,formData:FormData){
  const file=formData.get("file");
  const descripcion=String(formData.get("descripcion")??"").trim();
  if(!(file instanceof File)||!file.size)redirect(messagePath(`/tasks/${id}`,"error","Selecciona un archivo válido."));
  if(file.size>10*1024*1024)redirect(messagePath(`/tasks/${id}`,"error","El archivo supera el límite de 10 MB."));
  try{
    const contenidoBase64=Buffer.from(await file.arrayBuffer()).toString("base64");
    await mutateApi(`/tasks/${encodeURIComponent(id)}/evidence`,"POST",{nombre:file.name,mimeType:file.type||"application/octet-stream",contenidoBase64,descripcion:descripcion||null});
  }catch(error){if(error instanceof ApiError)redirect(messagePath(`/tasks/${id}`,"error",apiMessage(error)));throw error;}
  revalidatePath(`/tasks/${id}`);redirect(messagePath(`/tasks/${id}`,"message","Evidencia adjuntada."));
}


// Gestión de tareas existente en API; los permisos se vuelven a comprobar en NestJS.
import { deleteApi } from "../../lib/api";
import { taskContentInput, taskScheduleInput } from "../../lib/task-edit-input";

const taskEditPath = (id:string) => `/tasks/${encodeURIComponent(id)}/edit`;
const taskPath = (id:string) => `/tasks/${encodeURIComponent(id)}`;

async function patchTask(id:string, data:Record<string,unknown>, successMessage:string) {
  try { await mutateApi(`/tasks/${encodeURIComponent(id)}`, "PATCH", data); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(taskEditPath(id), "error", apiMessage(error))); throw error; }
  revalidatePath("/tasks"); revalidatePath(taskPath(id));
  redirect(messagePath(taskPath(id), "message", successMessage));
}

export async function updateTaskContent(id:string, formData:FormData) {
  const input=taskContentInput(formData);
  if (!input.value) {
    redirect(messagePath(taskEditPath(id), "error", input.error ?? "El contenido de la tarea no es válido."));
  }
  return patchTask(id, input.value, "Contenido de la tarea actualizado.");
}

export async function updateTaskSchedule(id:string, formData:FormData) {
  const input=taskScheduleInput(formData);
  if (!input.value) {
    redirect(messagePath(taskEditPath(id), "error", input.error ?? "Las fechas de la tarea no son válidas."));
  }
  return patchTask(id, input.value, "Fechas de la tarea actualizadas.");
}

export async function updateTaskResponsible(id:string, formData:FormData) {
  const responsableId=String(formData.get("responsableId")??"");
  return patchTask(id, {responsableId: responsableId || null}, "Responsable actualizado.");
}

async function taskRelationAction(id:string, url:string, method:"POST"|"DELETE", payload:Record<string,string>|null, success:string) {
  try {
    if (method === "POST") await mutateApi(url,"POST",payload);
    else await deleteApi(url);
  } catch (error) { if (error instanceof ApiError) redirect(messagePath(taskEditPath(id),"error",apiMessage(error))); throw error; }
  revalidatePath(taskPath(id));
  revalidatePath(taskEditPath(id));
  redirect(messagePath(taskEditPath(id),"message",success));
}

export async function addTaskCollaborator(id:string, formData:FormData) {
  const usuarioId=String(formData.get("usuarioId")??"");
  if (!usuarioId) redirect(messagePath(taskEditPath(id),"error","Selecciona un integrante."));
  return taskRelationAction(id,`/tasks/${encodeURIComponent(id)}/collaborators`,"POST",{usuarioId},"Colaborador agregado.");
}

export async function removeTaskCollaborator(id:string, usuarioId:string) {
  return taskRelationAction(id,`/tasks/${encodeURIComponent(id)}/collaborators/${encodeURIComponent(usuarioId)}`,"DELETE",null,"Colaborador retirado.");
}

export async function addTaskDependency(id:string, formData:FormData) {
  const dependeDeId=String(formData.get("dependeDeId")??"");
  if (!dependeDeId || dependeDeId===id) redirect(messagePath(taskEditPath(id),"error","Selecciona otra tarea válida del mismo proyecto."));
  return taskRelationAction(id,`/tasks/${encodeURIComponent(id)}/dependencies`,"POST",{dependeDeId},"Dependencia agregada.");
}

export async function removeTaskDependency(id:string, dependeDeId:string) {
  return taskRelationAction(id,`/tasks/${encodeURIComponent(id)}/dependencies/${encodeURIComponent(dependeDeId)}`,"DELETE",null,"Dependencia eliminada.");
}
