import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import * as argon2 from "argon2";
import { PrismaService } from "../prisma.service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const baseUrl = process.env.TEST_API_BASE_URL;
if (!testDatabaseUrl || !baseUrl) throw new Error("El entorno HTTP aislado es obligatorio.");
const databaseUrl = new URL(testDatabaseUrl);
const apiUrl = new URL(baseUrl);
if (!['localhost', '127.0.0.1'].includes(databaseUrl.hostname) || databaseUrl.port !== '56532' || databaseUrl.pathname !== '/sinertegia_test') {
  throw new Error("La prueba solo permite localhost:56532/sinertegia_test.");
}
if (!['localhost', '127.0.0.1'].includes(apiUrl.hostname) || apiUrl.port !== '4010') {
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

test("HTTP Solicitudes externas: aislamiento empresarial y seguimiento autorizado", async () => {
  const prisma = new PrismaService();
  await prisma.$connect();
  const suffix = randomUUID();
  const internalPassword = "Requests-internal-only-2026!";
  const clientPassword = "Requests-client-only-2026!";
  const userIds: string[] = [];
  const clientIds: string[] = [];
  const accountIds: string[] = [];
  const projectIds: string[] = [];
  const requestIds: string[] = [];

  try {
    const [adminRole, memberRole] = await Promise.all([
      prisma.rol.upsert({ where: { codigo: "ADMIN" }, update: {}, create: { codigo: "ADMIN", nombre: "Administrador de integración" } }),
      prisma.rol.upsert({ where: { codigo: "INTEGRANTE" }, update: {}, create: { codigo: "INTEGRANTE", nombre: "Integrante de integración" } }),
    ]);
    const internalHash = await argon2.hash(internalPassword);
    const createUser = async (name: string, roleId: string) => {
      const user = await prisma.usuario.create({ data: { nombre: name, correo: `${name.toLowerCase().replaceAll(' ', '-')}-${suffix}@example.test`, passwordHash: internalHash, roles: { create: { rolId: roleId } } } });
      userIds.push(user.id);
      return user;
    };
    const admin = await createUser("Admin Requests", adminRole.id);
    const member = await createUser("Member Requests", memberRole.id);
    const outsider = await createUser("Outsider Requests", memberRole.id);

    const createCompany = async (label: string) => {
      const client = await prisma.cliente.create({ data: { nombre: `Empresa ${label} ${suffix}` } });
      clientIds.push(client.id);
      const email = `contacto-${label.toLowerCase()}-${suffix}@example.test`;
      const contact = await prisma.contactoCliente.create({ data: { clienteId: client.id, nombre: `Contacto ${label}`, correo: email } });
      const account = await prisma.cuentaCliente.create({ data: { clienteId: client.id, contactoId: contact.id, passwordHash: await argon2.hash(clientPassword) } });
      accountIds.push(account.id);
      return { client, email, account };
    };
    const companyA = await createCompany("A");
    const companyB = await createCompany("B");

    const createProject = async (name: string, clientId: string, extraMemberId?: string) => {
      const project = await prisma.proyecto.create({ data: { clienteId: clientId, creadoPorId: admin.id, nombre: name, estado: "ACTIVE" } });
      projectIds.push(project.id);
      await prisma.proyectoMiembro.create({ data: { proyectoId: project.id, usuarioId: admin.id } });
      if (extraMemberId) await prisma.proyectoMiembro.create({ data: { proyectoId: project.id, usuarioId: extraMemberId } });
      await prisma.proyecto.update({ where: { id: project.id }, data: { responsableId: admin.id } });
      return project;
    };
    const projectA = await createProject(`Proyecto A ${suffix}`, companyA.client.id, member.id);
    const projectB = await createProject(`Proyecto B ${suffix}`, companyB.client.id);

    const internalLogin = async (correo: string) => {
      const response = await jsonRequest("POST", "/auth/login", { correo, password: internalPassword });
      assert.equal(response.status, 201);
      return (await response.json() as { accessToken: string }).accessToken;
    };
    const clientLogin = async (clienteId: string, correo: string) => {
      const response = await jsonRequest("POST", "/client-auth/login", { clienteId, correo, password: clientPassword });
      assert.equal(response.status, 201);
      return (await response.json() as { accessToken: string }).accessToken;
    };
    const [adminToken, memberToken, outsiderToken, companyAToken, companyBToken] = await Promise.all([
      internalLogin(admin.correo), internalLogin(member.correo), internalLogin(outsider.correo),
      clientLogin(companyA.client.id, companyA.email), clientLogin(companyB.client.id, companyB.email),
    ]);

    assert.equal((await request("/client/requests", { headers: bearer(companyAToken) })).status, 200);
    assert.equal((await jsonRequest("POST", "/client/requests", { proyectoId: projectB.id, titulo: "Acceso cruzado", descripcion: "No debe crearse" }, companyAToken)).status, 404);
    const createdResponse = await jsonRequest("POST", "/client/requests", { proyectoId: projectA.id, titulo: "Solicitud de integración", descripcion: "Creada con datos ficticios controlados" }, companyAToken);
    assert.equal(createdResponse.status, 201);
    const created = await createdResponse.json() as { id: string; estado: string };
    requestIds.push(created.id);
    assert.equal(created.estado, "PENDING");

    assert.equal((await request(`/client/requests/${created.id}`, { headers: bearer(companyBToken) })).status, 404, "otra empresa no descubre la solicitud");
    assert.equal((await request(`/requests/${created.id}`, { headers: bearer(outsiderToken) })).status, 404, "un integrante ajeno no descubre la solicitud");
    assert.equal((await jsonRequest("PATCH", `/requests/${created.id}`, { asignadoAId: member.id }, memberToken)).status, 403, "solo ADMIN asigna");
    assert.equal((await jsonRequest("PATCH", `/requests/${created.id}`, {}, adminToken)).status, 400);
    assert.equal((await jsonRequest("PATCH", `/requests/${created.id}`, { estado: "UNKNOWN" }, adminToken)).status, 400);

    const assignResponse = await jsonRequest("PATCH", `/requests/${created.id}`, { asignadoAId: member.id }, adminToken);
    assert.equal(assignResponse.status, 200);
    assert.equal((await jsonRequest("PATCH", `/requests/${created.id}`, { estado: "IN_PROGRESS" }, memberToken)).status, 200);
    assert.equal((await jsonRequest("POST", `/requests/${created.id}/comments`, { contenido: "Seguimiento del integrante" }, memberToken)).status, 201);
    const clientNotificationsResponse = await request("/client/notifications", { headers: bearer(companyAToken) });
    assert.equal(clientNotificationsResponse.status, 200);
    const clientNotifications = await clientNotificationsResponse.json() as { data: Array<{ id: string; tipo: string }> };
    const staffReply = clientNotifications.data.find(item => item.tipo === "REQUEST_STAFF_REPLY");
    assert.ok(staffReply, "la respuesta interna debe notificar a la cuenta cliente propietaria");
    assert.equal((await request("/client/notifications", { headers: bearer(companyBToken) }).then(response => response.json()) as { data: unknown[] }).data.length, 0);
    assert.equal((await jsonRequest("PATCH", `/client/notifications/${staffReply.id}/read`, {}, companyBToken)).status, 404);
    assert.equal((await jsonRequest("PATCH", `/client/notifications/${staffReply.id}/read`, {}, companyAToken)).status, 200);
    assert.equal((await jsonRequest("POST", `/client/requests/${created.id}/comments`, { contenido: "Respuesta de la empresa" }, companyAToken)).status, 201);

    const clientDetail = await request(`/client/requests/${created.id}`, { headers: bearer(companyAToken) });
    assert.equal(clientDetail.status, 200);
    assert.equal((await clientDetail.json() as { comentarios: unknown[] }).comentarios.length, 2);
    const internalList = await request(`/requests?state=IN_PROGRESS&projectId=${projectA.id}&assignedToId=${member.id}`, { headers: bearer(memberToken) });
    assert.equal(internalList.status, 200);
    assert.equal((await internalList.json() as { data: Array<{ id: string }> }).data.some(item => item.id === created.id), true);
    assert.equal((await jsonRequest("PATCH", `/requests/${created.id}`, { estado: "ATTENDED" }, memberToken)).status, 200);
    const stored = await prisma.solicitud.findUniqueOrThrow({ where: { id: created.id } });
    assert.equal(stored.estado, "ATTENDED");
    assert.ok(stored.resolvedAt);
    assert.ok(await prisma.auditoriaEvento.count({ where: { entidadTipo: "Solicitud", entidadId: created.id } }) >= 5);
    assert.ok(await prisma.notificacion.count({where:{solicitudId:created.id,destinatarioId:member.id}})>=2,"la asignación y respuesta cliente notifican al responsable interno");
  } finally {
    await prisma.auditoriaEvento.deleteMany({ where: { OR: [{ entidadTipo: "Solicitud", entidadId: { in: requestIds } }, { actorId: { in: userIds } }] } });
    await prisma.notificacion.deleteMany({where:{solicitudId:{in:requestIds}}});
    await prisma.notificacionCliente.deleteMany({where:{solicitudId:{in:requestIds}}});
    await prisma.solicitudComentario.deleteMany({ where: { solicitudId: { in: requestIds } } });
    await prisma.solicitud.deleteMany({ where: { id: { in: requestIds } } });
    await prisma.proyecto.updateMany({ where: { id: { in: projectIds } }, data: { responsableId: null } });
    await prisma.proyectoMiembro.deleteMany({ where: { proyectoId: { in: projectIds } } });
    await prisma.proyecto.deleteMany({ where: { id: { in: projectIds } } });
    await prisma.sesionCliente.deleteMany({ where: { cuentaId: { in: accountIds } } });
    await prisma.cuentaCliente.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.contactoCliente.deleteMany({ where: { clienteId: { in: clientIds } } });
    await prisma.cliente.deleteMany({ where: { id: { in: clientIds } } });
    await prisma.sesion.deleteMany({ where: { usuarioId: { in: userIds } } });
    await prisma.usuarioRol.deleteMany({ where: { usuarioId: { in: userIds } } });
    await prisma.usuario.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  }
});
