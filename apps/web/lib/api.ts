import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const base = process.env.API_BASE_URL;
export type User = { id: string; nombre: string; correo: string; roles: string[] };
export type Project = { id:string; nombre:string; estado:string; cliente:{id:string;nombre:string};responsable:{id:string;nombre:string}|null;totalTareas:number;totalMiembros:number };
export type Task = { id:string; titulo:string; estado:string; prioridad:string; avancePorcentaje:number;
  fechaLimite:string|null; proyecto:{id:string;nombre:string} };
export type Client = { id:string; nombre:string; correoContacto:string|null; telefono:string|null; activo:boolean };

async function api<T>(path: string): Promise<T> {
  if (!base) throw new Error("Falta API_BASE_URL en apps/web/.env.local");
  const token = (await cookies()).get("sinertegia_access")?.value;
  if (!token) redirect("/login");
  let response:Response;
  try { response = await fetch(`${base}${path}`, { headers:{Authorization:`Bearer ${token}`}, cache:"no-store" }); }
  catch { throw new Error("No se pudo conectar con la API. Verifica que NestJS esté funcionando."); }
  if (response.status === 401) redirect("/login");
  if (!response.ok) throw new Error(`Error consultando API: ${response.status}`);
  return response.json() as Promise<T>;
}
export const getMe = () => api<User>("/auth/me");
export const getProjects = () => api<{data:Project[]}>("/projects");
export const getTasks = () => api<{data:Task[]}>("/tasks/mine");
export const getAllTasks = () => api<{data:Task[]}>("/tasks");
export const getClients = () => api<{data:Client[]}>("/clients");
