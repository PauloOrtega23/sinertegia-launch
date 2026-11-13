"use server";import{revalidatePath}from"next/cache";import{redirect}from"next/navigation";import{ApiError,mutateApi}from"../../lib/api";const path=(value:string,key:"message"|"error",message:string)=>`${value}${value.includes("?")?"&":"?"}${key}=${encodeURIComponent(message)}`;
export async function createDeliverable(formData:FormData){const projectId=String(formData.get("projectId")??""),tareaId=String(formData.get("tareaId")??""),nombre=String(formData.get("nombre")??"").trim(),descripcion=String(formData.get("descripcion")??"").trim();if(!projectId||!nombre)redirect(path("/deliverables/new","error","Proyecto y nombre son obligatorios."));try{const item=await mutateApi<{id:string}>("/deliverables","POST",{projectId,tareaId:tareaId||null,nombre,descripcion:descripcion||null});revalidatePath("/deliverables");redirect(path(`/deliverables/${item.id}`,"message","Entregable creado."));}catch(error){if(error instanceof ApiError)redirect(path(`/deliverables/new?projectId=${projectId}`,"error",error.message));throw error;}}
export async function uploadDeliverableVersion(id:string,formData:FormData){const file=formData.get("file");if(!(file instanceof File)||!file.size)redirect(path(`/deliverables/${id}`,"error","Selecciona un archivo."));if(file.size>10*1024*1024)redirect(path(`/deliverables/${id}`,"error","El archivo supera 10 MB."));try{await mutateApi(`/deliverables/${encodeURIComponent(id)}/versions`,"POST",{nombre:file.name,mimeType:file.type||"application/octet-stream",contenidoBase64:Buffer.from(await file.arrayBuffer()).toString("base64")});revalidatePath(`/deliverables/${id}`);redirect(path(`/deliverables/${id}`,"message","Nueva versión publicada internamente."));}catch(error){if(error instanceof ApiError)redirect(path(`/deliverables/${id}`,"error",error.message));throw error;}}

export async function publishDeliverableForClient(id:string,versionId:string){
  let errorMessage:string|null=null;
  try{await mutateApi(`/deliverables/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/publish`,"PATCH",{});}
  catch(error){if(error instanceof ApiError)errorMessage=error.message;else throw error;}
  if(errorMessage)redirect(path(`/deliverables/${id}`,"error",errorMessage));
  revalidatePath(`/deliverables/${id}`);
  redirect(path(`/deliverables/${id}`,"message","Versión publicada para las cuentas autorizadas del cliente."));
}
export async function confirmDeliverableApproval(id:string,versionId:string){
  let errorMessage:string|null=null;
  try{await mutateApi(`/deliverables/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/confirm`,"POST",{});}
  catch(error){if(error instanceof ApiError)errorMessage=error.message;else throw error;}
  if(errorMessage)redirect(path(`/deliverables/${id}`,"error",errorMessage));
  revalidatePath(`/deliverables/${id}`);
  redirect(path(`/deliverables/${id}`,"message","Aprobación oficial confirmada."));
}
