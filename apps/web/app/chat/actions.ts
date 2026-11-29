"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, mutateApi } from "../../lib/api";

const message = (path:string,key:"message"|"error",value:string) => `${path}?${key}=${encodeURIComponent(value)}`;

export async function sendGeneralMessage(formData:FormData) {
  const contenido=String(formData.get("contenido")??"").trim();
  if(!contenido)redirect(message("/chat","error","Escribe un mensaje."));
  try{await mutateApi("/chat/general","POST",{contenido});}
  catch(error){if(error instanceof ApiError)redirect(message("/chat","error",error.message));throw error;}
  revalidatePath("/chat");redirect(message("/chat","message","Mensaje publicado."));
}

export async function markGeneralChatRead(){await mutateApi("/chat/general/read","POST",{});revalidatePath("/chat");}

export async function sendTaskChatMessage(taskId:string,formData:FormData){
  const contenido=String(formData.get("contenido")??"").trim();
  if(!contenido)redirect(message(`/tasks/${taskId}`,"error","Escribe un mensaje de chat."));
  try{await mutateApi(`/chat/tasks/${encodeURIComponent(taskId)}`,"POST",{contenido});}
  catch(error){if(error instanceof ApiError)redirect(message(`/tasks/${taskId}`,"error",error.message));throw error;}
  revalidatePath(`/tasks/${taskId}`);redirect(message(`/tasks/${taskId}`,"message","Mensaje enviado al chat de tarea."));
}

export async function markTaskChatRead(taskId:string){await mutateApi(`/chat/tasks/${encodeURIComponent(taskId)}/read`,"POST",{});revalidatePath(`/tasks/${taskId}`);}
