"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, mutateApi } from "../../lib/api";

const target = (key: "message" | "error", value: string) => `/meetings?${key}=${encodeURIComponent(value)}`;
/** Los campos se presentan explícitamente en hora CDMX (UTC-06), no la zona automática del servidor. */
function mexicoTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("Indica fecha y hora de la alternativa");
  const iso = `${value}:00-06:00`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) throw new Error("Fecha de la alternativa inválida");
  return parsed.toISOString();
}
export async function respondMeeting(id: string, formData: FormData) {
  const accion = String(formData.get("accion") ?? "");
  let body: { accion: string; inicioAlternativo?: string; finAlternativo?: string; motivo?: string; enlaceVirtual?: string } = { accion };
  try {
    if (accion === "COUNTER") {
      body = { ...body, inicioAlternativo: mexicoTime(String(formData.get("inicioAlternativo") ?? "")), finAlternativo: mexicoTime(String(formData.get("finAlternativo") ?? "")) };
    }
    if (accion === "REJECT") body.motivo = String(formData.get("motivo") ?? "").trim();
    if (accion !== "REJECT") body.enlaceVirtual = String(formData.get("enlaceVirtual") ?? "").trim();
    await mutateApi(`/meetings/${encodeURIComponent(id)}/respond`, "PATCH", body);
  } catch (error) {
    if (error instanceof ApiError || error instanceof Error) redirect(target("error", error.message));
    throw error;
  }
  revalidatePath("/meetings");
  revalidatePath("/dashboard");
  revalidatePath("/agenda");
  redirect(target("message", "La respuesta quedó registrada."));
}
