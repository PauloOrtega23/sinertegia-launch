import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import * as argon2 from "argon2";
import { JwtService } from "@nestjs/jwt";
import { io, type Socket } from "socket.io-client";
import { PrismaService } from "../prisma.service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const baseUrl = process.env.TEST_API_BASE_URL;
if (!testDatabaseUrl || !baseUrl) throw new Error("El entorno HTTP aislado es obligatorio.");
const databaseUrl = new URL(testDatabaseUrl);
const apiUrl = new URL(baseUrl);
if (!["localhost", "127.0.0.1"].includes(databaseUrl.hostname) || databaseUrl.port !== "56532" || databaseUrl.pathname !== "/sinertegia_test") {
  throw new Error("La prueba solo permite localhost:56532/sinertegia_test.");
}
if (!["localhost", "127.0.0.1"].includes(apiUrl.hostname) || apiUrl.port !== "4010") {
  throw new Error("La prueba solo permite la API aislada localhost:4010.");
}
process.env.DATABASE_URL = testDatabaseUrl;

const request = (path: string, init: RequestInit = {}) => fetch(`${baseUrl}/api/v1${path}`, init);
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const jsonRequest = (method: string, path: string, body: unknown, token?: string) => request(path, {
  method,
  headers: { "Content-Type": "application/json", ...(token ? bearer(token) : {}) },
  body: JSON.stringify(body),
});

test("HTTP Proyectos y Tareas: reglas, permisos, relaciones y auditoría", async () => {
  const prisma = new PrismaService();
  await prisma.$connect();
  const suffix = randomUUID();
  const password = "Integration-workflow-only-2026!";
  const userIds: string[] = [];
  const clientIds: string[] = [];
  const projectIds: string[] = [];
  const taskIds: string[] = [];
  const deliverableIds: string[] = [];

  try {
    const [adminRole, memberRole] = await Promise.all([
      prisma.rol.upsert({ where: { codigo: "ADMIN" }, update: {}, create: { codigo: "ADMIN", nombre: "Administrador de integración" } }),
      prisma.rol.upsert({ where: { codigo: "INTEGRANTE" }, update: {}, create: { codigo: "INTEGRANTE", nombre: "Integrante de integración" } }),
    ]);
    const passwordHash = await argon2.hash(password);
    const createUser = async (name: string, roleId: string, canCreate = false) => {
      const user = await prisma.usuario.create({ data: { nombre: name, correo: `${name.toLowerCase().replaceAll(" ", "-")}-${suffix}@example.test`, passwordHash, puedeCrearProyectos: canCreate, roles: { create: { rolId: roleId } } } });
      userIds.push(user.id);
      return user;
    };
    const admin = await createUser("Admin Workflow", adminRole.id);
    const lead = await createUser("Lead Workflow", memberRole.id, true);
    const collaborator = await createUser("Collaborator Workflow", memberRole.id);
    const outsider = await createUser("Outsider Workflow", memberRole.id);
    const login = async (correo: string) => {
      const response = await jsonRequest("POST", "/auth/login", { correo, password });
      assert.equal(response.status, 201);
      return (await response.json() as { accessToken: string }).accessToken;
    };
    const [adminToken, leadToken, collaboratorToken, outsiderToken] = await Promise.all([
      login(admin.correo), login(lead.correo), login(collaborator.correo), login(outsider.correo),
    ]);
    assert.equal((await request("/users", { headers: bearer(adminToken) })).status, 200);
    assert.equal((await request("/users", { headers: bearer(leadToken) })).status, 403);
    assert.equal((await jsonRequest("PATCH", `/users/${admin.id}`, { activo: false }, adminToken)).status, 400, "un administrador no se desactiva a sí mismo");
    const managedPassword = "Managed-user-only-2026!";
    const managedResponse = await jsonRequest("POST", "/users", { nombre: "Managed Integration", correo: `managed-${suffix}@example.test`, password: managedPassword, rol: "INTEGRANTE", puedeCrearProyectos: true }, adminToken);
    assert.equal(managedResponse.status, 201);
    const managed = await managedResponse.json() as { id: string; correo: string };
    userIds.push(managed.id);
    const managedLogin = await jsonRequest("POST", "/auth/login", { correo: managed.correo, password: managedPassword });
    assert.equal(managedLogin.status, 201);
    const managedSession = await managedLogin.json() as { accessToken: string; refreshToken: string };
    assert.equal((await jsonRequest("PATCH", `/users/${managed.id}`, { activo: false, rol: "INTEGRANTE", puedeCrearProyectos: false }, adminToken)).status, 200);
    assert.equal((await request("/auth/me", { headers: bearer(managedSession.accessToken) })).status, 401);
    assert.equal((await jsonRequest("POST", "/auth/refresh", { refreshToken: managedSession.refreshToken })).status, 401, "desactivar usuario revoca sus sesiones");

    const clientResponse = await jsonRequest("POST", "/clients", { nombre: `Cliente Workflow ${suffix}` }, adminToken);
    assert.equal(clientResponse.status, 201);
    const client = await clientResponse.json() as { id: string };
    clientIds.push(client.id);

    assert.equal((await jsonRequest("POST", "/projects", { clienteId: client.id, nombre: "Sin responsable" }, adminToken)).status, 400);
    assert.equal((await jsonRequest("POST", "/projects", { clienteId: client.id, responsableId: outsider.id, nombre: "No autorizado" }, outsiderToken)).status, 403);
    assert.equal((await jsonRequest("POST", "/projects", { clienteId: client.id, responsableId: lead.id, nombre: "Fechas inválidas", fechaInicio: "2026-12-20", fechaFinEstimada: "2026-12-01" }, adminToken)).status, 400);

    const projectResponse = await jsonRequest("POST", "/projects", {
      clienteId: client.id,
      responsableId: lead.id,
      nombre: `Proyecto Workflow ${suffix}`,
      estado: "ACTIVE",
      fechaInicio: "2026-11-01",
      fechaFinEstimada: "2026-12-31",
    }, leadToken);
    assert.equal(projectResponse.status, 201);
    const project = await projectResponse.json() as { id: string; responsableId: string };
    projectIds.push(project.id);
    assert.equal(project.responsableId, lead.id);
    assert.equal((await request(`/projects/${project.id}`, { headers: bearer(outsiderToken) })).status, 404, "un integrante ajeno no descubre el proyecto");
    assert.equal((await jsonRequest("POST", `/projects/${project.id}/members`, { usuarioId: collaborator.id }, adminToken)).status, 201);
    assert.equal((await request(`/projects/${project.id}/members/${lead.id}`, { method: "DELETE", headers: bearer(adminToken) })).status, 400, "el responsable principal no puede retirarse");
    assert.equal((await request(`/projects/${project.id}/members/${collaborator.id}`, { method: "DELETE", headers: bearer(adminToken) })).status, 200);
    assert.equal((await jsonRequest("POST", `/projects/${project.id}/members`, { usuarioId: collaborator.id }, adminToken)).status, 201, "un miembro retirado puede reactivarse");
    const event = await prisma.evento.create({ data: { proyectoId: project.id, organizadorId: lead.id, tipo: "MEETING", titulo: "Evento de integración", iniciaEn: new Date("2026-11-10T16:00:00.000Z"), terminaEn: new Date("2026-11-10T17:00:00.000Z") } });
    const notification = await prisma.notificacion.create({ data: { destinatarioId: lead.id, actorId: admin.id, tipo: "INTEGRATION", titulo: "Aviso de integración", mensaje: "Notificación ficticia controlada", proyectoId: project.id } });
    assert.equal((await jsonRequest("PATCH", `/projects/${project.id}`, { descripcion: "Edición no administrativa" }, leadToken)).status, 403);
    const filtered = await request(`/projects?clientId=${client.id}&state=ACTIVE&archived=false`, { headers: bearer(leadToken) });
    assert.equal(filtered.status, 200);
    assert.equal((await filtered.json() as { data: Array<{ id: string }> }).data.some(item => item.id === project.id), true);

    const createTask = async (body: Record<string, unknown>, token = leadToken) => {
      const response = await jsonRequest("POST", "/tasks", { proyectoId: project.id, ...body }, token);
      if (response.status === 201) {
        const item = await response.json() as { id: string; estado: string };
        taskIds.push(item.id);
        return { response, item };
      }
      return { response, item: undefined };
    };
    assert.equal((await createTask({ titulo: "No permitido" }, collaboratorToken)).response.status, 403);
    assert.equal((await createTask({ titulo: "Responsable duplicado", responsableId: lead.id, colaboradorIds: [lead.id] })).response.status, 400);
    assert.equal((await createTask({ titulo: "Fuera de proyecto", fechaFinEstimada: "2027-01-01" })).response.status, 400);
    assert.equal((await createTask({ titulo: "Estado legado", estado: "LEGACY_BLOCKED" })).response.status, 400);

    const parentResult = await createTask({ titulo: "Tarea principal", responsableId: lead.id, colaboradorIds: [collaborator.id], prioridad: "HIGH" });
    assert.equal(parentResult.response.status, 201);
    const parentId = parentResult.item!.id;
    assert.equal(parentResult.item!.estado, "ASSIGNED");
    const unassignedResult = await createTask({ titulo: "Tarea opcional sin responsable" });
    assert.equal(unassignedResult.response.status, 201);
    assert.equal(unassignedResult.item!.estado, "PENDING");
    assert.equal((await jsonRequest("PATCH", `/tasks/${parentId}/kanban`, { estado: "IN_PROGRESS", position: 0 }, collaboratorToken)).status, 403, "un colaborador no reordena la planificación del proyecto");
    assert.equal((await jsonRequest("PATCH", `/tasks/${parentId}/kanban`, { estado: "UNKNOWN", position: 0 }, leadToken)).status, 400);
    const kanbanMove = await jsonRequest("PATCH", `/tasks/${parentId}/kanban`, { estado: "IN_PROGRESS", position: 0 }, leadToken);
    assert.equal(kanbanMove.status, 200);
    const persistedKanban = await prisma.tarea.findUniqueOrThrow({ where: { id: parentId } });
    assert.equal(persistedKanban.estado, "IN_PROGRESS");
    assert.equal(persistedKanban.ordenKanban, 0);

    const states = ["PENDING", "ASSIGNED", "IN_PROGRESS", "PAUSED", "IN_REVIEW", "COMPLETED", "CANCELLED"] as const;
    for (const state of states) {
      const result = await createTask({ titulo: `Estado ${state}`, estado: state, ...(state === "ASSIGNED" ? { responsableId: lead.id } : {}) });
      assert.equal(result.response.status, 201, `el estado aprobado ${state} debe aceptarse`);
      assert.equal(result.item!.estado, state);
    }

    const ownerChecklist = await jsonRequest("POST", `/tasks/${parentId}/checklist`, { contenido: "Checklist colaborador", propietarioId: collaborator.id }, leadToken);
    assert.equal(ownerChecklist.status, 201);
    const checklist = await ownerChecklist.json() as { id: string };
    assert.equal((await jsonRequest("PATCH", `/tasks/${parentId}/checklist/${checklist.id}`, { completado: true }, collaboratorToken)).status, 200);
    const leadChecklistResponse = await jsonRequest("POST", `/tasks/${parentId}/checklist`, { contenido: "Checklist responsable", propietarioId: lead.id }, leadToken);
    const leadChecklist = await leadChecklistResponse.json() as { id: string };
    assert.equal((await jsonRequest("PATCH", `/tasks/${parentId}/checklist/${leadChecklist.id}`, { completado: true }, collaboratorToken)).status, 403, "un colaborador no modifica checklist ajeno");
    assert.equal((await jsonRequest("PATCH", `/tasks/${parentId}`, { responsableId: collaborator.id }, collaboratorToken)).status, 403, "un colaborador no reasigna la tarea");
    assert.equal((await jsonRequest("POST", `/tasks/${parentId}/comments`, { contenido: "Comentario del colaborador" }, collaboratorToken)).status, 201);
    const evidenceResponse = await jsonRequest("POST", `/tasks/${parentId}/evidence`, { nombre: "evidencia.txt", mimeType: "text/plain", contenidoBase64: Buffer.from("evidencia aislada").toString("base64"), descripcion: "Archivo ficticio de integración" }, collaboratorToken);
    assert.equal(evidenceResponse.status, 201);
    const evidence = await evidenceResponse.json() as { id: string };
    assert.equal((await jsonRequest("POST", `/tasks/${parentId}/evidence`, { nombre: "ajena.txt", mimeType: "text/plain", contenidoBase64: Buffer.from("no permitido").toString("base64") }, outsiderToken)).status, 403);
    const evidenceList = await request(`/tasks/${parentId}/evidence`, { headers: bearer(leadToken) });
    assert.equal(evidenceList.status, 200);
    assert.equal((await evidenceList.json() as { data: Array<{ id: string }> }).data.some(item => item.id === evidence.id), true);
    const evidenceDownload = await request(`/tasks/${parentId}/evidence/${evidence.id}/download`, { headers: bearer(collaboratorToken) });
    assert.equal(evidenceDownload.status, 200);
    assert.equal(await evidenceDownload.text(), "evidencia aislada");
    assert.equal((await jsonRequest("POST","/deliverables",{projectId:project.id,nombre:"No autorizado"},collaboratorToken)).status,403);
    const deliverableResponse=await jsonRequest("POST","/deliverables",{projectId:project.id,tareaId:parentId,nombre:"Entregable de integración",descripcion:"Versionado interno"},leadToken);assert.equal(deliverableResponse.status,201);const deliverable=await deliverableResponse.json()as{id:string};deliverableIds.push(deliverable.id);
    assert.equal((await jsonRequest("POST",`/deliverables/${deliverable.id}/versions`,{nombre:"entregable.txt",mimeType:"text/plain",contenidoBase64:Buffer.from("versión uno").toString("base64")},collaboratorToken)).status,403);
    const versionResponse=await jsonRequest("POST",`/deliverables/${deliverable.id}/versions`,{nombre:"entregable.txt",mimeType:"text/plain",contenidoBase64:Buffer.from("versión uno").toString("base64")},leadToken);assert.equal(versionResponse.status,201);const version=await versionResponse.json()as{id:string;numeroVersion:number};assert.equal(version.numeroVersion,1);
    assert.equal((await request(`/deliverables/${deliverable.id}`,{headers:bearer(outsiderToken)})).status,404);
    const versionDownload=await request(`/deliverables/${deliverable.id}/versions/${version.id}/download`,{headers:bearer(leadToken)});assert.equal(versionDownload.status,200);assert.equal(await versionDownload.text(),"versión uno");
    assert.equal((await jsonRequest("POST", "/chat/general", { contenido: "Mensaje general de integración" }, leadToken)).status, 201);
    const unreadBefore = await request("/chat/unread", { headers: bearer(collaboratorToken) });
    assert.equal(unreadBefore.status, 200);
    assert.ok((await unreadBefore.json() as { total: number }).total >= 1);
    assert.equal((await jsonRequest("POST", "/chat/general/read", {}, collaboratorToken)).status, 201);
    assert.equal((await request("/chat/general", { headers: bearer(collaboratorToken) })).status, 200);
    assert.equal((await jsonRequest("POST", `/chat/tasks/${parentId}`, { contenido: "Mensaje de tarea" }, collaboratorToken)).status, 201);
    assert.equal((await request(`/chat/tasks/${parentId}`, { headers: bearer(leadToken) })).status, 200);
    assert.equal((await request(`/chat/tasks/${parentId}`, { headers: bearer(outsiderToken) })).status, 403, "un usuario no participante no entra al chat de tarea");
    const getSocketToken = async (token:string) => { const response=await jsonRequest("POST","/chat/socket-token",{},token);assert.equal(response.status,201);return (await response.json() as {token:string}).token; };
    const socketUrl=new URL(baseUrl).origin;
    const connectSocket=(token:string)=>new Promise<Socket>((resolve,reject)=>{const socket=io(`${socketUrl}/chat`,{auth:{token},transports:["websocket"],forceNew:true,reconnection:false});socket.once("connect",()=>resolve(socket));socket.once("connect_error",reject);});
    const rejectedClientToken=await new JwtService({secret:process.env.JWT_SECRET}).signAsync({sub:randomUUID(),kind:"CLIENT",clienteId:randomUUID()});
    await new Promise<void>((resolve,reject)=>{const socket=io(`${socketUrl}/chat`,{auth:{token:rejectedClientToken},transports:["websocket"],forceNew:true,reconnection:false});socket.once("connect",()=>{socket.disconnect();reject(new Error("una cuenta cliente no debe conectar al chat interno"));});socket.once("connect_error",()=>{socket.disconnect();resolve();});});
    const [leadSocket,outsiderSocket]=await Promise.all([connectSocket(await getSocketToken(leadToken)),connectSocket(await getSocketToken(outsiderToken))]);
    const emitAck=<T>(socket:Socket,event:string,payload:unknown)=>new Promise<T>(resolve=>socket.emit(event,payload,resolve));
    const deniedJoin=await emitAck<{ok:boolean;status:number}>(outsiderSocket,"chat:join",{scope:"TASK",taskId:parentId});
    assert.equal(deniedJoin.ok,false);assert.equal(deniedJoin.status,403);
    const allowedJoin=await emitAck<{ok:boolean}>(leadSocket,"chat:join",{scope:"TASK",taskId:parentId});assert.equal(allowedJoin.ok,true);
    const clientMessageId=randomUUID();
    const firstSocketMessage=await emitAck<{ok:boolean;message:{id:string};duplicate:boolean}>(leadSocket,"chat:message",{scope:"TASK",taskId:parentId,clientMessageId,contenido:"Mensaje WebSocket persistido"});
    const repeatedSocketMessage=await emitAck<{ok:boolean;message:{id:string};duplicate:boolean}>(leadSocket,"chat:message",{scope:"TASK",taskId:parentId,clientMessageId,contenido:"Mensaje WebSocket persistido"});
    assert.equal(firstSocketMessage.ok,true);assert.equal(repeatedSocketMessage.duplicate,true);assert.equal(repeatedSocketMessage.message.id,firstSocketMessage.message.id);
    assert.equal(await prisma.mensajeChat.count({where:{clientMessageId}}),1,"la reconexión no duplica mensajes con el mismo identificador de cliente");
    leadSocket.disconnect();outsiderSocket.disconnect();

    await prisma.proyectoMiembro.update({where:{proyectoId_usuarioId:{proyectoId:project.id,usuarioId:collaborator.id}},data:{activo:false,leftAt:new Date()}});
    assert.equal((await request(`/chat/tasks/${parentId}`, { headers: bearer(collaboratorToken) })).status, 403, "revocar la membresía retira el acceso al chat aunque siga como colaborador");
    await prisma.proyectoMiembro.update({where:{proyectoId_usuarioId:{proyectoId:project.id,usuarioId:collaborator.id}},data:{activo:true,leftAt:null}});

    const dependencyA = (await createTask({ titulo: "Dependencia A" })).item!.id;
    const dependencyB = (await createTask({ titulo: "Dependencia B" })).item!.id;
    assert.equal((await jsonRequest("POST", `/tasks/${dependencyB}/dependencies`, { dependeDeId: dependencyA }, leadToken)).status, 201);
    assert.equal((await jsonRequest("POST", `/tasks/${dependencyA}/dependencies`, { dependeDeId: dependencyB }, leadToken)).status, 400, "la API debe rechazar ciclos");
    assert.equal((await jsonRequest("POST", `/tasks/${dependencyA}/dependencies`, { dependeDeId: dependencyA }, leadToken)).status, 400);

    const childResult = await createTask({ titulo: "Subtarea pendiente", parentId, responsableId: lead.id });
    assert.equal(childResult.response.status, 201);
    assert.equal((await jsonRequest("PATCH", `/tasks/${parentId}`, { estado: "COMPLETED" }, leadToken)).status, 400, "la principal no completa con subtareas pendientes");
    assert.equal((await jsonRequest("PATCH", `/tasks/${childResult.item!.id}`, { estado: "COMPLETED" }, leadToken)).status, 200);
    assert.equal((await jsonRequest("PATCH", `/tasks/${parentId}`, { estado: "COMPLETED" }, leadToken)).status, 200);

    const productivity = await request("/productivity?period=month", { headers: bearer(leadToken) });
    assert.equal(productivity.status, 200);
    const productivityBody = await productivity.json() as { totalTasks: number; contributors: Array<{ usuario: { id: string }; total: number }> };
    assert.equal(productivityBody.totalTasks, 1, "el total empresarial cuenta tareas, no contribuciones individuales");
    assert.equal(productivityBody.contributors.some(item => item.usuario.id === lead.id && item.total === 1), true);
    assert.equal(productivityBody.contributors.some(item => item.usuario.id === collaborator.id && item.total === 1), true);
    assert.equal((await request("/productivity?period=month", { headers: bearer(outsiderToken) })).status, 403);

    const detail = await request(`/tasks/${parentId}`, { headers: bearer(collaboratorToken) });
    assert.equal(detail.status, 200);
    const detailBody = await detail.json() as { historial: unknown[]; checklist: unknown[]; subtareas: unknown[] };
    assert.ok(detailBody.historial.length > 0);
    assert.equal(detailBody.checklist.length, 2);
    assert.equal(detailBody.subtareas.length, 1);
    assert.ok(await prisma.auditoriaEvento.count({ where: { actorId: { in: userIds } } }) > 0, "las operaciones deben registrar auditoría");

    const agenda = await request("/agenda?from=2026-11-01&to=2026-12-31&type=all", { headers: bearer(leadToken) });
    assert.equal(agenda.status, 200);
    const agendaItems = (await agenda.json() as { items: Array<{ id: string }> }).items;
    assert.equal(agendaItems.some(item => item.id === event.id), true);
    assert.equal(agendaItems.some(item => item.id === project.id), true);
    assert.equal((await request("/agenda?from=2026-12-31&to=2026-01-01", { headers: bearer(leadToken) })).status, 400);
    const notifications = await request("/notifications?unread=true", { headers: bearer(leadToken) });
    assert.equal(notifications.status, 200);
    assert.equal((await notifications.json() as { data: Array<{ id: string }> }).data.some(item => item.id === notification.id), true);
    assert.equal((await request(`/notifications/${notification.id}/read`, { method: "PATCH", headers: bearer(leadToken) })).status, 200);
    assert.equal((await request(`/notifications/${notification.id}/read`, { method: "PATCH", headers: bearer(outsiderToken) })).status, 404, "un usuario no puede leer notificaciones ajenas");

    const reportResponse = await request(`/reports?projectId=${project.id}&from=2026-11-01&to=2026-12-31`, { headers: bearer(leadToken) });
    assert.equal(reportResponse.status, 200);
    const report = await reportResponse.json() as { summary:{projects:number;tasks:number};projects:Array<{id:string}> };
    assert.equal(report.summary.projects, 1);assert.equal(report.projects[0]?.id, project.id);assert.ok(report.summary.tasks >= taskIds.length);
    assert.equal((await request(`/reports?projectId=${project.id}`, { headers: bearer(outsiderToken) })).status, 403, "un integrante no exporta un proyecto ajeno");
    const pdfReport = await request(`/reports/export.pdf?projectId=${project.id}&from=2026-11-01&to=2026-12-31`, { headers: bearer(leadToken) });
    assert.equal(pdfReport.status, 200);assert.match(pdfReport.headers.get("content-type")??"",/application\/pdf/);assert.equal(Buffer.from(await pdfReport.arrayBuffer()).subarray(0,4).toString(),"%PDF");
    const excelReport = await request(`/reports/export.xlsx?projectId=${project.id}&from=2026-11-01&to=2026-12-31`, { headers: bearer(leadToken) });
    assert.equal(excelReport.status, 200);assert.match(excelReport.headers.get("content-type")??"",/spreadsheetml/);assert.equal(Buffer.from(await excelReport.arrayBuffer()).subarray(0,2).toString(),"PK");

    assert.equal((await request(`/projects/${project.id}/archive`, { method: "PATCH", headers: bearer(adminToken) })).status, 200);
    const archived = await request(`/projects?archived=true&clientId=${client.id}`, { headers: bearer(adminToken) });
    assert.equal(archived.status, 200);
    assert.equal((await archived.json() as { data: Array<{ id: string }> }).data.some(item => item.id === project.id), true);
  } finally {
    await prisma.auditoriaEvento.deleteMany({ where: { actorId: { in: userIds } } });
    await prisma.lecturaChat.deleteMany({ where: { usuarioId: { in: userIds } } });
    await prisma.mensajeChat.deleteMany({ where: { autorId: { in: userIds } } });
    await prisma.conversacionChat.deleteMany({ where: { tareaId: { in: taskIds } } });
    await prisma.contribucionProductividad.deleteMany({ where: { proyectoId: { in: projectIds } } });
    await prisma.notificacion.deleteMany({ where: { OR: [{ destinatarioId: { in: userIds } }, { actorId: { in: userIds } }] } });
    await prisma.eventoAsistente.deleteMany({ where: { usuarioId: { in: userIds } } });
    await prisma.evento.deleteMany({ where: { proyectoId: { in: projectIds } } });
    await prisma.tareaDependencia.deleteMany({ where: { proyectoId: { in: projectIds } } });
    const deliverableFiles=await prisma.entregableVersion.findMany({where:{entregableId:{in:deliverableIds}},select:{archivoId:true}});
    await prisma.entregableVersion.deleteMany({where:{entregableId:{in:deliverableIds}}});
    await prisma.entregable.deleteMany({where:{id:{in:deliverableIds}}});
    await prisma.archivo.deleteMany({where:{id:{in:deliverableFiles.map(item=>item.archivoId)}}});
    await prisma.checklistTarea.deleteMany({ where: { proyectoId: { in: projectIds } } });
    await prisma.evidencia.deleteMany({ where: { tareaId: { in: taskIds } } });
    await prisma.comentario.deleteMany({ where: { tareaId: { in: taskIds } } });
    await prisma.tareaHistorial.deleteMany({ where: { tareaId: { in: taskIds } } });
    await prisma.tareaColaborador.deleteMany({ where: { proyectoId: { in: projectIds } } });
    await prisma.tarea.deleteMany({ where: { proyectoId: { in: projectIds } } });
    await prisma.archivo.deleteMany({ where: { uploadedById: { in: userIds }, bucket: "task-evidence-local" } });
    await prisma.proyecto.updateMany({ where: { id: { in: projectIds } }, data: { responsableId: null } });
    await prisma.proyectoMiembro.deleteMany({ where: { proyectoId: { in: projectIds } } });
    await prisma.proyecto.deleteMany({ where: { id: { in: projectIds } } });
    await prisma.cliente.deleteMany({ where: { id: { in: clientIds } } });
    await prisma.sesion.deleteMany({ where: { usuarioId: { in: userIds } } });
    await prisma.usuarioRol.deleteMany({ where: { usuarioId: { in: userIds } } });
    await prisma.usuario.deleteMany({ where: { id: { in: userIds } } });
    await prisma.onModuleDestroy();
  }
});
