import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const base = process.env.API_BASE_URL;
export type User = { id: string; nombre: string; correo: string; roles: string[]; puedeCrearProyectos?: boolean };
export type Project = { id:string; nombre:string; descripcion:string|null; estado:string; fechaInicio:string|null; fechaFinEstimada:string|null; cliente:{id:string;nombre:string};responsable:{id:string;nombre:string}|null;totalTareas:number;totalMiembros:number };
export type ProjectDetail = { id:string; nombre:string; descripcion:string|null; estado:string; fechaInicio:string|null; fechaFinEstimada:string|null; archivedAt:string|null; cliente:{id:string;nombre:string}; responsableMiembro:{usuario:{id:string;nombre:string;correo:string}}|null; miembros:Array<{usuario:{id:string;nombre:string;correo:string}}>; _count:{tareas:number;entregables:number;eventos:number} };
export type UserOption = { id:string; nombre:string; correo:string };
export type Task = { id:string; parentId?:string|null; _count?:{subtareas:number;checklist:number;comentarios:number}; titulo:string; descripcion?:string|null; estado:string; prioridad:string; avancePorcentaje:number; ordenKanban?:number; fechaInicio?:string|null; fechaFinEstimada?:string|null;
  fechaLimite:string|null; proyecto:{id:string;nombre:string}; responsableMiembro?:{usuario:{id:string;nombre:string}}|null; colaboradores?:Array<{usuario:{id:string;nombre:string}}>;
  dependeDe?:Array<{dependeDe:{id:string;titulo:string;estado:string}}> };
export type TaskDetail = Omit<Task,"proyecto"|"responsableMiembro"|"colaboradores"> & { proyecto:{id:string;nombre:string;responsableId:string|null}; responsableMiembro:{usuario:{id:string;nombre:string;correo:string}}|null;
  colaboradores:Array<{usuario:{id:string;nombre:string;correo:string}}>;
  subtareas:Array<{id:string;titulo:string;estado:string;avancePorcentaje:number}>;
  checklist:Array<{id:string;contenido:string;completado:boolean;propietario:{id:string;nombre:string}}>;
  dependeDe:Array<{dependeDe:{id:string;titulo:string;estado:string}}>;
  comentarios:Array<{id:string;contenido:string;createdAt:string;autor:{id:string;nombre:string}}>;
  historial:Array<{id:string;accion:string;createdAt:string;actor:{id:string;nombre:string}|null}> };
export type TaskEvidence = { id:string; descripcion:string|null; createdAt:string; autor:{id:string;nombre:string}; archivo:{id:string;nombreOriginal:string;mimeType:string;tamanoBytes:string|number;createdAt:string} };
export type Client = { id:string; nombre:string; correoContacto:string|null; telefono:string|null; activo:boolean; _count?: { contactos:number; proyectos:number } };
export type ClientDetail = Client & { proyectos: Array<{ id:string; nombre:string; estado:string; archivedAt?:string|null }>; _count?: { contactos:number; observaciones:number; archivos:number } };
export type Contact = { id:string; nombre:string; correo:string; telefono:string|null; cargo:string|null; activo:boolean };
export type ClientNote = { id:string; contenido:string; createdAt:string; updatedAt:string; autor:{id:string;nombre:string} };
export type ClientInvitation = { id:string; expiresAt:string; usedAt:string|null; revokedAt:string|null; createdAt:string; contacto:{id:string;nombre:string;correo:string}; creadoPor:{id:string;nombre:string} };
export type ClientFile = { id:string; descripcion:string|null; createdAt:string; archivo:{ id:string; nombreOriginal:string; mimeType:string; tamanoBytes:string|number; createdAt:string } };
export type ClientInput = { nombre:string; correoContacto?:string | null; telefono?:string | null };
export type DashboardProjectItem = { id:string; nombre:string; estado:string; cliente:string; totalTareas:number };
export type DashboardRequestItem = { id:string; titulo:string; estado:string; updatedAt:string; proyecto:{ id:string; nombre:string } };
export type DashboardMeetingItem = { id:string; titulo:string; tipo:string; iniciaEn:string; terminaEn:string; proyecto:{ id:string; nombre:string } };
export type DashboardActivityItem = { id:string; accion:string; entidadTipo:string; entidadId:string; actor:string|null; createdAt:string };
export type DashboardFeedSection = "myTasks"|"attentionProjects"|"priorityTasks"|"meetings"|"requests"|"activity";
export type DashboardFeedItem = Task|DashboardProjectItem|DashboardRequestItem|DashboardMeetingItem|DashboardActivityItem;
export type DashboardFeedResponse = { section:DashboardFeedSection;data:DashboardFeedItem[];meta:{page:number;pageSize:number;total:number;totalPages:number} };
export type DashboardData = {
  generatedAt:string;
  scope:"PORTFOLIO"|"PERSONAL";
  summary:{dueTasks:number;attentionProjects:number;pendingRequests:number;upcomingMeetings:number;totalMainTasks:number;completedMainTasks:number};
  myWork:{leadProjects:number;memberProjects:number;overdue:number;dueToday:number;dueWeek:number};
  myTaskDistribution:{pending:number;inProgress:number;waiting:number;closed:number};
  feedTotals:Record<DashboardFeedSection,number>;
  myPriorityTasks:Task[];
  priorityTasks:Task[];
  attentionProjects:DashboardProjectItem[];
  requests:DashboardRequestItem[];
  meetings:DashboardMeetingItem[];
  activity:DashboardActivityItem[];
};
export type ChatMessage = { id:string; contenido:string; createdAt:string; autor:{id:string;nombre:string} };
export type ProductivityReport = { period:"week"|"month"|"year";start:string;totalTasks:number;contributors:Array<{usuario:{id:string;nombre:string};total:number;responsable:number;colaborador:number}>;contributions:Array<{id:string;rol:"RESPONSABLE"|"COLABORADOR";completedAt:string;usuario:{id:string;nombre:string};proyecto:{id:string;nombre:string};tarea:{id:string;titulo:string}}> };
export type AgendaItem={id:string;type:"PROJECT"|"TASK"|"EVENT";title:string;start:string;end:string|null;context:string;href:string;state?:string;eventType?:string};
export type NotificationItem={id:string;tipo:string;titulo:string;mensaje:string;createdAt:string;leidaEn:string|null;proyectoId:string|null;tareaId:string|null;eventoId:string|null;solicitudId:string|null;entregableId:string|null};
export type InternalUser={id:string;nombre:string;correo:string;activo:boolean;puedeCrearProyectos:boolean;createdAt:string;roles:Array<{rol:{codigo:"ADMIN"|"INTEGRANTE";nombre:string}}>};
export type ExternalRequest={id:string;titulo:string;descripcion:string;estado:string;createdAt:string;updatedAt:string;proyecto:{id:string;nombre:string;cliente:{id:string;nombre:string}};asignadoA:{id:string;nombre:string}|null;cuentaCliente:{contacto:{nombre:string}}|null;registradoPor:{id:string;nombre:string}|null;_count:{comentarios:number}};
export type ExternalRequestDetail=Omit<ExternalRequest,"_count">&{proyecto:{id:string;nombre:string;responsableId:string|null;cliente:{id:string;nombre:string}};asignadoA:{id:string;nombre:string;correo:string}|null;cuentaCliente:{contacto:{nombre:string;correo:string}}|null;comentarios:Array<{id:string;contenido:string;createdAt:string;autorUsuario:{id:string;nombre:string}|null;autorCuenta:{contacto:{nombre:string}}|null}>};
export type OperationsReport={scope:"PORTFOLIO"|"AUTHORIZED_PROJECTS";filters:{from:string;to:string;projectId:string|null};summary:{projects:number;tasks:number;completedTasks:number;overdueTasks:number;requests:number;contributions:number};projects:Array<{id:string;nombre:string;cliente:string;estado:string;archivado:boolean;tareas:number;completadas:number;vencidas:number}>;taskStates:Array<{estado:string;total:number}>;productivity:Array<{usuario:{id:string;nombre:string};total:number;responsable:number;colaborador:number}>;requestStates:Array<{estado:string;total:number}>;dueTasks:Array<{id:string;titulo:string;estado:string;fechaLimite:string;proyecto:string;cliente:string;vencida:boolean}>};
export type Meeting = {
  id: string; titulo: string; descripcion: string | null;
  inicioPropuesto: string; finPropuesto: string;
  inicioAlternativo: string | null; finAlternativo: string | null;
  estado: "PROPOSED" | "COUNTERPROPOSED" | "CONFIRMED" | "REJECTED";
  enlaceVirtual: string | null; motivoRechazo: string | null;
  confirmadaEn: string | null; createdAt: string;
  proyecto: { id: string; nombre: string; responsableId: string | null; cliente: { id: string; nombre: string } };
  propuestaPor: { id: string; contacto: { nombre: string } };
  respondidaPor: { id: string; nombre: string } | null;
  aceptadaPor: { id: string; contacto: { nombre: string } } | null;
};
export type Deliverable={id:string;nombre:string;descripcion:string|null;createdAt:string;proyecto:{id:string;nombre:string;cliente:{nombre:string}};tarea:{id:string;titulo:string}|null;creadoPor:{id:string;nombre:string};_count:{versiones:number}};
export type DeliverableDetail=Omit<Deliverable,"_count">&{proyecto:{id:string;nombre:string;responsableId:string|null;cliente:{nombre:string}};versiones:Array<{id:string;numeroVersion:number;estadoRevision:string;visibleCliente:boolean;submittedAt:string;reviewedAt:string|null;
  archivo:{id:string;nombreOriginal:string;mimeType:string;tamanoBytes:string|number};
  enviadoPor:{id:string;nombre:string};revisadoPor:{id:string;nombre:string}|null;
  respuestas:Array<{id:string;decision:"APPROVE"|"CHANGES_REQUESTED";comentario:string|null;createdAt:string;cuentaCliente:{contacto:{nombre:string}}}>}>};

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
export async function deleteApi<T>(path: string): Promise<T> {
  return request<T>(path, { method: "DELETE" });
}
export const getMe = () => api<User>("/auth/me");
export const getDashboard = () => api<DashboardData>("/dashboard");
export const getProjects = (filters: { q?:string; state?:string; clientId?:string; archived?:"true"|"false"; scope?:"lead"|"member"|"all"; page?:number } = {}) => {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.state) params.set("state", filters.state);
  if (filters.clientId) params.set("clientId", filters.clientId);
  if (filters.archived) params.set("archived", filters.archived);
  if (filters.scope) params.set("scope",filters.scope);
  if (filters.page) params.set("page", String(filters.page));
  const query = params.size ? `?${params.toString()}` : "";
  return api<{data:Project[];meta:{page:number;pageSize:number;total:number;totalPages:number};scopeCounts:{lead:number;member:number}}>(`/projects${query}`);
};
export const getProject = (id:string) => api<ProjectDetail>(`/projects/${encodeURIComponent(id)}`);
export const getUserOptions = () => api<{data:UserOption[]}>("/users/options");
export const getTasks = () => api<{data:Task[]}>("/tasks/mine");
export const getAllTasks = (filters:{projectId?:string;state?:string;priority?:string;responsibleId?:string;mine?:boolean;q?:string;page?:number;pageSize?:number}={}) => {
  const params=new URLSearchParams();
  if(filters.projectId)params.set("projectId",filters.projectId);
  if(filters.state)params.set("state",filters.state);
  if(filters.priority)params.set("priority",filters.priority);
  if(filters.responsibleId)params.set("responsibleId",filters.responsibleId);
  if(filters.mine)params.set("mine","true");
  if(filters.q)params.set("q",filters.q);
  if(filters.page)params.set("page",String(filters.page));
  if(filters.pageSize)params.set("pageSize",String(filters.pageSize));
  const query=params.size?`?${params.toString()}`:"";
  return api<{data:Task[];meta:{page:number;pageSize:number;total:number;totalPages:number}}>(`/tasks${query}`);
};
export const getTask = (id:string) => api<TaskDetail>(`/tasks/${encodeURIComponent(id)}`);
export const getTaskEvidence = (id:string) => api<{data:TaskEvidence[]}>(`/tasks/${encodeURIComponent(id)}/evidence`);
export const getClients = (filters: { q?: string; active?: "true" | "false"; page?: number; pageSize?: number } = {}) => {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.active) params.set("active", filters.active);
  if (filters.page) params.set("page", String(filters.page));
  if (filters.pageSize) params.set("pageSize", String(filters.pageSize));
  const query = params.size ? `?${params.toString()}` : "";
  return api<{data:Client[];meta:{page:number;pageSize:number;total:number;totalPages:number}}>(`/clients${query}`);
};
export const getClient = (id: string) => api<ClientDetail>(`/clients/${encodeURIComponent(id)}`);
export const getClientContacts = (id: string) => api<{data:Contact[]}>(`/clients/${encodeURIComponent(id)}/contacts`);
export const getClientNotes = (id: string) => api<{data:ClientNote[]}>(`/clients/${encodeURIComponent(id)}/notes`);
export const getClientInvitations = (id: string) => api<{data:ClientInvitation[]}>(`/clients/${encodeURIComponent(id)}/invitations`);
export const getClientFiles = (id: string) => api<{data:ClientFile[]}>(`/clients/${encodeURIComponent(id)}/files`);
export const getGeneralChat = () => api<{data:ChatMessage[]}>("/chat/general?limit=100");
export const getTaskChat = (id:string) => api<{data:ChatMessage[]}>(`/chat/tasks/${encodeURIComponent(id)}?limit=100`);
export const getChatUnread = () => api<{total:number;conversations:Record<string,number>}>("/chat/unread");
export const getProductivity = (period:"week"|"month"|"year"="month",projectId?:string) => api<ProductivityReport>(`/productivity?${new URLSearchParams({period,...(projectId?{projectId}:{})}).toString()}`);
export const getAgenda=(filters:{from?:string;to?:string;type?:"all"|"projects"|"tasks"|"events"}={})=>api<{from:string;to:string;type:string;items:AgendaItem[]}>(`/agenda?${new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([,value])=>value)) as Record<string,string>).toString()}`);
export const getNotifications=(unread?:"true"|"false")=>api<{data:NotificationItem[];meta:{page:number;pageSize:number;total:number;totalPages:number;unread:number}}>(`/notifications${unread?`?unread=${unread}`:""}`);
export const getUsers=()=>api<{data:InternalUser[]}>("/users");
export const getRequests=(filters:{state?:string;projectId?:string}={})=>api<{data:ExternalRequest[]}>(`/requests?${new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([,value])=>value)) as Record<string,string>).toString()}`);
export const getRequest=(id:string)=>api<ExternalRequestDetail>(`/requests/${encodeURIComponent(id)}`);
export const getReports=(filters:{from?:string;to?:string;projectId?:string}={})=>api<OperationsReport>(`/reports?${new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([,value])=>value)) as Record<string,string>).toString()}`);
export const getDeliverables=(projectId?:string)=>api<{data:Deliverable[]}>(`/deliverables${projectId?`?projectId=${encodeURIComponent(projectId)}`:""}`);
export const getDeliverable=(id:string)=>api<DeliverableDetail>(`/deliverables/${encodeURIComponent(id)}`);

export const getMeetings = () => api<{data:Meeting[]}>("/meetings");
