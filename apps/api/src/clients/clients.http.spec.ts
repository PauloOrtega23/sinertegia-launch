import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import * as argon2 from "argon2";
import { PrismaService } from "../prisma.service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const baseUrl = process.env.TEST_API_BASE_URL;
if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL es obligatoria.");
const databaseUrl = new URL(testDatabaseUrl);
if (!["localhost", "127.0.0.1"].includes(databaseUrl.hostname) || databaseUrl.port !== "56532" || databaseUrl.pathname !== "/sinertegia_test") {
  throw new Error("TEST_DATABASE_URL debe ser exactamente la base aislada localhost:56532/sinertegia_test.");
}
if (!baseUrl) throw new Error("TEST_API_BASE_URL debe apuntar a la API Nest aislada.");
const apiUrl = new URL(baseUrl);
if (!["localhost", "127.0.0.1"].includes(apiUrl.hostname) || apiUrl.port !== "4010") {
  throw new Error("TEST_API_BASE_URL debe usar exclusivamente localhost:4010.");
}
process.env.DATABASE_URL = testDatabaseUrl;

const missingId = "00000000-0000-4000-8000-000000000001";

async function request(path: string, init: RequestInit = {}) {
  return fetch(`${baseUrl}/api/v1${path}`, init);
}
function bearer(token: string) { return { Authorization: `Bearer ${token}` }; }

test("HTTP Clientes: autenticación, autorización y errores de validación", async () => {
  const prisma = new PrismaService();
  await prisma.$connect();
  const createdUserIds: string[] = [];
  const createdClientIds: string[] = [];

  try {
    const suffix = randomUUID();
    const testPassword = "integration-test-password";
    const passwordHash = await argon2.hash(testPassword);
    const adminRole = await prisma.rol.upsert({ where: { codigo: "ADMIN" }, update: {}, create: { codigo: "ADMIN", nombre: "Administrador de integración" } });
    const memberRole = await prisma.rol.upsert({ where: { codigo: "INTEGRANTE" }, update: {}, create: { codigo: "INTEGRANTE", nombre: "Integrante de integración" } });
    const admin = await prisma.usuario.create({ data: { nombre: "Admin HTTP", correo: `admin-${suffix}@example.test`, passwordHash, roles: { create: { rolId: adminRole.id } } } });
    const member = await prisma.usuario.create({ data: { nombre: "Miembro HTTP", correo: `member-${suffix}@example.test`, passwordHash, roles: { create: { rolId: memberRole.id } } } });
    createdUserIds.push(admin.id, member.id);
    const login = async (correo: string) => {
      const response = await request("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo, password: testPassword }),
      });
      const responseText = await response.text();
      assert.equal(response.status, 201, `inicio de sesión de prueba: ${correo}; respuesta: ${responseText}`);
      const body = JSON.parse(responseText) as { accessToken: string };
      assert.equal(typeof body.accessToken, "string");
      return body.accessToken;
    };
    const adminToken = await login(admin.correo);
    const memberToken = await login(member.correo);
    const clientBody = { nombre: `Cliente HTTP ${suffix}`, correoContacto: "cliente@example.test", telefono: "5550000000" };
    const json = (body: unknown, token?: string): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json", ...(token ? bearer(token) : {}) }, body: JSON.stringify(body) });

    for (const [path, init] of [
      ["/clients", {}],
      ["/clients", json(clientBody)],
      [`/clients/${missingId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nombre: "Sin token" }) }],
      [`/clients/${missingId}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ activo: false }) }],
    ] as const) {
      assert.equal((await request(path, init)).status, 401, `sin token: ${path}`);
    }

    assert.equal((await request("/clients", json(clientBody, memberToken))).status, 403);
    const created = await request("/clients", json(clientBody, adminToken));
    assert.equal(created.status, 201);
    const client = await created.json() as { id: string };
    createdClientIds.push(client.id);
    const patch = (path: string, body: unknown, token: string) => request(path, { method: "PATCH", headers: { "Content-Type": "application/json", ...bearer(token) }, body: JSON.stringify(body) });
    assert.equal((await patch(`/clients/${client.id}`, { nombre: "No autorizado" }, memberToken)).status, 403);
    assert.equal((await patch(`/clients/${client.id}/status`, { activo: false }, memberToken)).status, 403);

    assert.equal((await request("/clients?active=incorrecto", { headers: bearer(adminToken) })).status, 400);
    assert.equal((await request("/clients/uuid-invalido", { headers: bearer(adminToken) })).status, 400);
    assert.equal((await patch(`/clients/${client.id}`, {}, adminToken)).status, 400);

    assert.equal((await request(`/clients/${missingId}`, { headers: bearer(adminToken) })).status, 404);
    assert.equal((await patch(`/clients/${missingId}`, { nombre: "No existe" }, adminToken)).status, 404);
    assert.equal((await patch(`/clients/${missingId}/status`, { activo: false }, adminToken)).status, 404);

    await prisma.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION fail_client_audit_integration() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'Fallo de auditoría inducido para integración';
      END;
      $$ LANGUAGE plpgsql;
      DROP TRIGGER IF EXISTS fail_client_audit_integration_trigger ON auditoria_evento;
      CREATE TRIGGER fail_client_audit_integration_trigger
      BEFORE INSERT ON auditoria_evento
      FOR EACH ROW
      WHEN (NEW.entidad_tipo = 'Cliente' AND NEW.actor_id = '${admin.id}'::uuid)
      EXECUTE FUNCTION fail_client_audit_integration();
    `);
    try {
      const failedName = `Cliente rollback ${suffix}`;
      assert.equal((await request("/clients", json({ nombre: failedName }, adminToken))).status, 500);
      assert.equal(await prisma.cliente.count({ where: { nombre: failedName } }), 0, "la creación debe revertirse si falla la auditoría");

      const changedName = `Cambio que debe revertirse ${suffix}`;
      assert.equal((await patch(`/clients/${client.id}`, { nombre: changedName }, adminToken)).status, 500);
      assert.equal((await prisma.cliente.findUniqueOrThrow({ where: { id: client.id } })).nombre, clientBody.nombre, "la edición debe revertirse si falla la auditoría");

      assert.equal((await patch(`/clients/${client.id}/status`, { activo: false }, adminToken)).status, 500);
      assert.equal((await prisma.cliente.findUniqueOrThrow({ where: { id: client.id } })).activo, true, "el estado debe revertirse si falla la auditoría");
    } finally {
      await prisma.$executeRawUnsafe("DROP TRIGGER IF EXISTS fail_client_audit_integration_trigger ON auditoria_evento;");
      await prisma.$executeRawUnsafe("DROP FUNCTION IF EXISTS fail_client_audit_integration();");
    }
  } finally {
    await prisma.auditoriaEvento.deleteMany({ where: { OR: [{ actorId: { in: createdUserIds } }, { entidadId: { in: createdClientIds } }] } });
    await prisma.sesion.deleteMany({ where: { usuarioId: { in: createdUserIds } } });
    await prisma.cliente.deleteMany({ where: { id: { in: createdClientIds } } });
    await prisma.usuarioRol.deleteMany({ where: { usuarioId: { in: createdUserIds } } });
    await prisma.usuario.deleteMany({ where: { id: { in: createdUserIds } } });
    await prisma.onModuleDestroy();
  }
});

test("HTTP Clientes: contactos, archivos, invitaciones y aislamiento empresarial", async () => {
  const prisma = new PrismaService();
  await prisma.$connect();
  const suffix = randomUUID();
  const password = "Integration-clients-only-2026!";
  const userIds: string[] = [];
  const clientIds: string[] = [];
  const fileIds: string[] = [];

  const jsonRequest = (method: string, path: string, body: unknown, token?: string) => request(path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? bearer(token) : {}) },
    body: JSON.stringify(body),
  });
  const login = async (correo: string) => {
    const response = await jsonRequest("POST", "/auth/login", { correo, password });
    assert.equal(response.status, 201);
    return (await response.json() as { accessToken: string }).accessToken;
  };

  try {
    const [adminRole, memberRole] = await Promise.all([
      prisma.rol.upsert({ where: { codigo: "ADMIN" }, update: {}, create: { codigo: "ADMIN", nombre: "Administrador de integración" } }),
      prisma.rol.upsert({ where: { codigo: "INTEGRANTE" }, update: {}, create: { codigo: "INTEGRANTE", nombre: "Integrante de integración" } }),
    ]);
    const passwordHash = await argon2.hash(password);
    const admin = await prisma.usuario.create({ data: { nombre: "Admin Clientes", correo: `admin-clients-${suffix}@example.test`, passwordHash, roles: { create: { rolId: adminRole.id } } } });
    const member = await prisma.usuario.create({ data: { nombre: "Integrante Clientes", correo: `member-clients-${suffix}@example.test`, passwordHash, roles: { create: { rolId: memberRole.id } } } });
    userIds.push(admin.id, member.id);
    const [adminToken, memberToken] = await Promise.all([login(admin.correo), login(member.correo)]);

    const createClient = async (nombre: string) => {
      const response = await jsonRequest("POST", "/clients", { nombre }, adminToken);
      assert.equal(response.status, 201);
      const item = await response.json() as { id: string };
      clientIds.push(item.id);
      return item.id;
    };
    const [companyA, companyB] = await Promise.all([createClient(`Empresa A ${suffix}`), createClient(`Empresa B ${suffix}`)]);

    const contactResponse = await jsonRequest("POST", `/clients/${companyA}/contacts`, {
      nombre: "Contacto Empresa A",
      correo: `contact-a-${suffix}@example.test`,
      telefono: "5551002000",
      cargo: "Coordinación",
    }, adminToken);
    assert.equal(contactResponse.status, 201);
    const contact = await contactResponse.json() as { id: string; correo: string };
    assert.equal(contact.correo, `contact-a-${suffix}@example.test`);
    assert.equal((await jsonRequest("POST", `/clients/${companyA}/contacts`, { nombre: "No autorizado", correo: `forbidden-${suffix}@example.test` }, memberToken)).status, 403);

    const noteResponse = await jsonRequest("POST", `/clients/${companyA}/notes`, { contenido: "Observación de integración" }, memberToken);
    assert.equal(noteResponse.status, 201);
    const note = await noteResponse.json() as { id: string };
    assert.equal((await jsonRequest("PATCH", `/clients/${companyA}/notes/${note.id}`, { contenido: "Observación actualizada" }, memberToken)).status, 200);

    const fileContent = "contenido privado de integración";
    const upload = await jsonRequest("POST", `/clients/${companyA}/files`, {
      nombre: "privado.txt",
      mimeType: "text/plain",
      contenidoBase64: Buffer.from(fileContent).toString("base64"),
      descripcion: "Archivo controlado",
    }, adminToken);
    assert.equal(upload.status, 201);
    const uploaded = await upload.json() as { id: string; archivo: { id: string; tamanoBytes: string } };
    fileIds.push(uploaded.archivo.id);
    assert.equal(uploaded.archivo.tamanoBytes, String(Buffer.byteLength(fileContent)));
    const download = await request(`/clients/${companyA}/files/${uploaded.id}/download`, { headers: bearer(adminToken) });
    assert.equal(download.status, 200);
    assert.equal(await download.text(), fileContent);
    assert.equal((await request(`/clients/${companyB}/files/${uploaded.id}/download`, { headers: bearer(adminToken) })).status, 404, "un vínculo de otra empresa no debe resolverse");
    assert.equal((await jsonRequest("POST", `/clients/${companyA}/files`, { nombre: "x.txt", mimeType: "text/plain", contenidoBase64: "eA==" }, memberToken)).status, 403);
    assert.equal((await jsonRequest("POST", `/clients/${companyA}/files`, { nombre: "x.exe", mimeType: "application/x-msdownload", contenidoBase64: "eA==" }, adminToken)).status, 400);

    const invitationResponse = await jsonRequest("POST", `/clients/${companyA}/invitations`, { contactoId: contact.id }, adminToken);
    assert.equal(invitationResponse.status, 201);
    const invitation = await invitationResponse.json() as { activationToken: string; activationCode: string };
    const clientPassword = "Client-integration-only-2026!";
    const activation = await jsonRequest("POST", "/client-auth/activate", { token: invitation.activationToken, codigo: invitation.activationCode, password: clientPassword });
    assert.equal(activation.status, 201);
    const clientAccess = await activation.json() as { accessToken: string };
    assert.equal((await jsonRequest("POST", "/client-auth/activate", { token: invitation.activationToken, codigo: invitation.activationCode, password: clientPassword })).status, 401, "la invitación es de un solo uso");

    const clientLogin = await jsonRequest("POST", "/client-auth/login", { clienteId: companyA, correo: contact.correo, password: clientPassword });
    assert.equal(clientLogin.status, 201);
    assert.equal((await jsonRequest("POST", "/client-auth/login", { clienteId: companyB, correo: contact.correo, password: clientPassword })).status, 401, "la cuenta no cruza empresas");
    const mobileLogin = await jsonRequest("POST", "/client-auth/mobile/login", { correo: contact.correo, password: clientPassword });
    assert.equal(mobileLogin.status, 201, "Android inicia sesión sin recibir clienteId desde la interfaz");
    assert.equal((await jsonRequest("POST", "/client-auth/mobile/login", { correo: contact.correo, password: "incorrecta" })).status, 401);
    const mobileRecovery = await jsonRequest("POST", "/client-auth/password/mobile-forgot", { correo: contact.correo });
    assert.equal(mobileRecovery.status, 201);
    assert.match((await mobileRecovery.json() as { message: string }).message, /Si la cuenta existe/i, "la recuperación móvil no afirma que se envió correo");
    const me = await request("/client/me", { headers: bearer(clientAccess.accessToken) });
    assert.equal(me.status, 200);
    assert.equal((await me.json() as { cliente: { id: string } }).cliente.id, companyA);
    assert.equal((await request(`/clients/${companyB}/files`, { headers: bearer(clientAccess.accessToken) })).status, 401, "un token cliente no autentica como usuario interno");

    const revokedContactResponse = await jsonRequest("POST", `/clients/${companyA}/contacts`, { nombre: "Contacto revocado", correo: `revoked-${suffix}@example.test` }, adminToken);
    const revokedContact = await revokedContactResponse.json() as { id: string };
    const revokedInvitationResponse = await jsonRequest("POST", `/clients/${companyA}/invitations`, { contactoId: revokedContact.id }, adminToken);
    const revokedInvitation = await revokedInvitationResponse.json() as { id: string; activationToken: string; activationCode: string };
    assert.equal((await request(`/clients/${companyA}/invitations/${revokedInvitation.id}/revoke`, { method: "PATCH", headers: bearer(adminToken) })).status, 200);
    assert.equal((await jsonRequest("POST", "/client-auth/activate", { token: revokedInvitation.activationToken, codigo: revokedInvitation.activationCode, password: clientPassword })).status, 401);
  } finally {
    await prisma.auditoriaEvento.deleteMany({ where: { OR: [{ actorId: { in: userIds } }, { entidadId: { in: clientIds } }] } });
    await prisma.recuperacionPasswordCliente.deleteMany({ where: { cuenta: { clienteId: { in: clientIds } } } });
    await prisma.sesionCliente.deleteMany({ where: { cuenta: { clienteId: { in: clientIds } } } });
    await prisma.cuentaCliente.deleteMany({ where: { clienteId: { in: clientIds } } });
    await prisma.invitacionCliente.deleteMany({ where: { clienteId: { in: clientIds } } });
    await prisma.archivoCliente.deleteMany({ where: { clienteId: { in: clientIds } } });
    await prisma.archivo.deleteMany({ where: { id: { in: fileIds } } });
    await prisma.observacionCliente.deleteMany({ where: { clienteId: { in: clientIds } } });
    await prisma.contactoCliente.deleteMany({ where: { clienteId: { in: clientIds } } });
    await prisma.sesion.deleteMany({ where: { usuarioId: { in: userIds } } });
    await prisma.cliente.deleteMany({ where: { id: { in: clientIds } } });
    await prisma.usuarioRol.deleteMany({ where: { usuarioId: { in: userIds } } });
    await prisma.usuario.deleteMany({ where: { id: { in: userIds } } });
    await prisma.onModuleDestroy();
  }
});
