import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const base = process.env.API_BASE_URL;
export type User = { id: string; nombre: string; correo: string; roles: string[] };
export type Project = { id:string; nombre:string; estado:string; cliente:{id:string;nombre:string};responsable:{id:string;nombre:string}|null;totalTareas:number;totalMiembros:number };
export type Task = { id:string; titulo:string; estado:string; prioridad:string; avancePorcentaje:number;
  fechaLimite:string|null; proyecto:{id:string;nombre:string} };
export type Client = { id:string; nombre:string; correoContacto:string|null; telefono:string|null; activo:boolean };
export type ClientDetail = Client & { proyectos: Array<{ id:string; nombre:string; estado:string }> };
export type ClientInput = { nombre:string; correoContacto?:string | null; telefono?:string | null };

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!base) throw new Error("Falta API_BASE_URL en apps/web/.env.local");
  const token = (await cookies()).get("sinertegia_access")?.value;
  if (!token) redirect("/login");
  let response:Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, ...init?.headers },
      cache:"no-store",
    });
  }
  catch { throw new Error("No se pudo conectar con la API. Verifica que NestJS esté funcionando."); }
  if (response.status === 401) redirect("/login");
  if (!response.ok) {
    let message = `Error consultando API: ${response.status}`;
    try {
      const payload = await response.json() as { message?: string | string[] };
      if (Array.isArray(payload.message)) message = payload.message.join(". ");
      else if (payload.message) message = payload.message;
    } catch { /* La respuesta de error no incluye JSON. */ }
    throw new ApiError(response.status, message);
  }
  return response.json() as Promise<T>;
}
async function api<T>(path: string): Promise<T> { return request<T>(path); }
export async function mutateApi<T>(path: string, method: "POST" | "PATCH", body: unknown): Promise<T> {
  return request<T>(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}
export const getMe = () => api<User>("/auth/me");
export const getProjects = () => api<{data:Project[]}>("/projects");
export const getTasks = () => api<{data:Task[]}>("/tasks/mine");
export const getAllTasks = () => api<{data:Task[]}>("/tasks");
export const getClients = (filters: { q?: string; active?: "true" | "false" } = {}) => {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.active) params.set("active", filters.active);
  const query = params.size ? `?${params.toString()}` : "";
  return api<{data:Client[]}>(`/clients${query}`);
};
export const getClient = (id: string) => api<ClientDetail>(`/clients/${encodeURIComponent(id)}`);
