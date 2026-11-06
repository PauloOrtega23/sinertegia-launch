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
