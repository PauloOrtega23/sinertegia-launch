"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, mutateApi, type ClientInput } from "../../lib/api";

function messagePath(path: string, key: "error" | "message", value: string) {
  return `${path}?${key}=${encodeURIComponent(value)}`;
}

function getInput(formData: FormData, clearEmptyFields = false): ClientInput | string {
  const nombre = String(formData.get("nombre") ?? "").trim();
  const correoContacto = String(formData.get("correoContacto") ?? "").trim();
  const telefono = String(formData.get("telefono") ?? "").trim();

  if (!nombre) return "El nombre del cliente es obligatorio.";
  if (nombre.length > 160) return "El nombre no puede superar 160 caracteres.";
  if (correoContacto && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoContacto)) return "Ingresa un correo electrónico válido.";
  if (correoContacto.length > 160) return "El correo no puede superar 160 caracteres.";
  if (telefono.length > 25) return "El teléfono no puede superar 25 caracteres.";

  return {
    nombre,
    ...(correoContacto ? { correoContacto } : clearEmptyFields ? { correoContacto: null } : {}),
    ...(telefono ? { telefono } : clearEmptyFields ? { telefono: null } : {}),
  };
}

function apiMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "No se pudo completar la operación. Intenta nuevamente.";
}

export async function createClient(formData: FormData) {
  const input = getInput(formData);
  if (typeof input === "string") redirect(messagePath("/clients/new", "error", input));
  try {
    await mutateApi("/clients", "POST", input);
  } catch (error) {
    if (error instanceof ApiError) redirect(messagePath("/clients/new", "error", apiMessage(error)));
    throw error;
  }
  revalidatePath("/clients");
  redirect(messagePath("/clients", "message", "Cliente registrado correctamente."));
}

export async function updateClient(id: string, formData: FormData) {
  const input = getInput(formData, true);
  if (typeof input === "string") redirect(messagePath(`/clients/${id}/edit`, "error", input));
  try {
    await mutateApi(`/clients/${encodeURIComponent(id)}`, "PATCH", input);
  } catch (error) {
    if (error instanceof ApiError) redirect(messagePath(`/clients/${id}/edit`, "error", apiMessage(error)));
    throw error;
  }
  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  redirect(messagePath(`/clients/${id}`, "message", "Datos del cliente actualizados."));
}

export async function changeClientStatus(id: string, activo: boolean) {
  try {
    await mutateApi(`/clients/${encodeURIComponent(id)}/status`, "PATCH", { activo });
  } catch (error) {
    if (error instanceof ApiError) redirect(messagePath(`/clients/${id}`, "error", apiMessage(error)));
    throw error;
  }
  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  redirect(messagePath(`/clients/${id}`, "message", activo ? "Cliente activado correctamente." : "Cliente desactivado correctamente."));
}

export async function createContact(clientId: string, formData: FormData) {
  const nombre = String(formData.get("nombre") ?? "").trim();
  const correo = String(formData.get("correo") ?? "").trim();
  const telefono = String(formData.get("telefono") ?? "").trim();
  const cargo = String(formData.get("cargo") ?? "").trim();
  if (!nombre || !correo) redirect(messagePath(`/clients/${clientId}?tab=contacts`, "error", "Nombre y correo son obligatorios."));
  try { await mutateApi(`/clients/${encodeURIComponent(clientId)}/contacts`, "POST", { nombre, correo, ...(telefono ? { telefono } : {}), ...(cargo ? { cargo } : {}) }); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/clients/${clientId}?tab=contacts`, "error", apiMessage(error))); throw error; }
  revalidatePath(`/clients/${clientId}`); redirect(messagePath(`/clients/${clientId}?tab=contacts`, "message", "Contacto registrado correctamente."));
}

export async function updateContact(clientId: string, contactId: string, formData: FormData) {
  const nombre = String(formData.get("nombre") ?? "").trim();
  const correo = String(formData.get("correo") ?? "").trim();
  const telefono = String(formData.get("telefono") ?? "").trim();
  const cargo = String(formData.get("cargo") ?? "").trim();
  if (!nombre || !correo) redirect(messagePath(`/clients/${clientId}?tab=contacts`, "error", "Nombre y correo son obligatorios."));
  try { await mutateApi(`/clients/${encodeURIComponent(clientId)}/contacts/${encodeURIComponent(contactId)}`, "PATCH", { nombre, correo, telefono: telefono || null, cargo: cargo || null }); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/clients/${clientId}?tab=contacts`, "error", apiMessage(error))); throw error; }
  revalidatePath(`/clients/${clientId}`); redirect(messagePath(`/clients/${clientId}?tab=contacts`, "message", "Contacto actualizado correctamente."));
}

export async function changeContactStatus(clientId: string, contactId: string, activo: boolean) {
  try { await mutateApi(`/clients/${encodeURIComponent(clientId)}/contacts/${encodeURIComponent(contactId)}/status`, "PATCH", { activo }); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/clients/${clientId}?tab=contacts`, "error", apiMessage(error))); throw error; }
  revalidatePath(`/clients/${clientId}`); redirect(messagePath(`/clients/${clientId}?tab=contacts`, "message", activo ? "Contacto activado." : "Contacto desactivado."));
}

export async function createNote(clientId: string, formData: FormData) {
  const contenido = String(formData.get("contenido") ?? "").trim();
  if (!contenido) redirect(messagePath(`/clients/${clientId}?tab=notes`, "error", "La observación no puede estar vacía."));
  try { await mutateApi(`/clients/${encodeURIComponent(clientId)}/notes`, "POST", { contenido }); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/clients/${clientId}?tab=notes`, "error", apiMessage(error))); throw error; }
  revalidatePath(`/clients/${clientId}`); redirect(messagePath(`/clients/${clientId}?tab=notes`, "message", "Observación registrada."));
}

export async function createInvitation(clientId: string, formData: FormData) {
  const contactoId = String(formData.get("contactoId") ?? "");
  if (!contactoId) redirect(messagePath(`/clients/${clientId}?tab=invitations`, "error", "Selecciona un contacto."));
  try { await mutateApi(`/clients/${encodeURIComponent(clientId)}/invitations`, "POST", { contactoId }); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/clients/${clientId}?tab=invitations`, "error", apiMessage(error))); throw error; }
  revalidatePath(`/clients/${clientId}`); redirect(messagePath(`/clients/${clientId}?tab=invitations`, "message", "Invitación creada. Configura la entrega mediante el proveedor de correo."));
}

export type InvitationActionState = { error?: string; activationToken?: string; activationCode?: string; expiresAt?: string };

export async function issueInvitation(clientId: string, _previous: InvitationActionState, formData: FormData): Promise<InvitationActionState> {
  const contactoId = String(formData.get("contactoId") ?? "");
  if (!contactoId) return { error: "Selecciona un contacto activo." };
  try {
    const result = await mutateApi<{activationToken:string;activationCode:string;expiresAt:string;delivery:"NOT_CONFIGURED"}>(`/clients/${encodeURIComponent(clientId)}/invitations`, "POST", { contactoId });
    revalidatePath(`/clients/${clientId}`);
    return { activationToken: result.activationToken, activationCode: result.activationCode, expiresAt: result.expiresAt };
  } catch (error) { return { error: apiMessage(error) }; }
}

export async function revokeInvitation(clientId: string, invitationId: string) {
  try { await mutateApi(`/clients/${encodeURIComponent(clientId)}/invitations/${encodeURIComponent(invitationId)}/revoke`, "PATCH", {}); }
  catch (error) { if (error instanceof ApiError) redirect(messagePath(`/clients/${clientId}?tab=invitations`, "error", apiMessage(error))); throw error; }
  revalidatePath(`/clients/${clientId}`); redirect(messagePath(`/clients/${clientId}?tab=invitations`, "message", "Invitación revocada."));
}

export async function uploadClientFile(clientId: string, formData: FormData) {
  const file = formData.get("archivo");
  const descripcion = String(formData.get("descripcion") ?? "").trim();
  if (!(file instanceof File) || !file.size) redirect(messagePath(`/clients/${clientId}?tab=files`, "error", "Selecciona un archivo para cargar."));
  if (file.size > 10 * 1024 * 1024) redirect(messagePath(`/clients/${clientId}?tab=files`, "error", "El archivo supera el límite local de 10 MB."));
  try {
    const contenidoBase64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    await mutateApi(`/clients/${encodeURIComponent(clientId)}/files`, "POST", { nombre: file.name, mimeType: file.type || "application/octet-stream", contenidoBase64, ...(descripcion ? { descripcion } : {}) });
  } catch (error) { if (error instanceof ApiError) redirect(messagePath(`/clients/${clientId}?tab=files`, "error", apiMessage(error))); throw error; }
  revalidatePath(`/clients/${clientId}`);
  redirect(messagePath(`/clients/${clientId}?tab=files`, "message", "Archivo privado cargado correctamente."));
}
