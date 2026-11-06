import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import * as argon2 from "argon2";
import { PrismaService } from "../prisma.service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const baseUrl = process.env.TEST_API_BASE_URL;
if (!testDatabaseUrl || !testDatabaseUrl.includes("sinertegia_test")) {
  throw new Error("TEST_DATABASE_URL debe apuntar explícitamente a la base aislada sinertegia_test.");
}
if (!baseUrl) throw new Error("TEST_API_BASE_URL debe apuntar a la API Nest aislada.");
process.env.DATABASE_URL = testDatabaseUrl;

const missingId = "00000000-0000-4000-8000-000000000001";

async function request(path: string, init: RequestInit = {}) {
  return fetch(`${baseUrl}/api/v1${path}`, init);
}
function bearer(token: string) { return { Authorization: `Bearer ${token}` }; }

test("HTTP Clientes: autenticación, autorización y errores de validación", async () => {
  const prisma = new PrismaService();
  await prisma.$connect();

  try {
    const suffix = randomUUID();
    const testPassword = "integration-test-password";
    const passwordHash = await argon2.hash(testPassword);
    const adminRole = await prisma.rol.upsert({ where: { codigo: "ADMIN" }, update: {}, create: { codigo: "ADMIN", nombre: "Administrador de integración" } });
    const memberRole = await prisma.rol.upsert({ where: { codigo: "INTEGRANTE" }, update: {}, create: { codigo: "INTEGRANTE", nombre: "Integrante de integración" } });
    const admin = await prisma.usuario.create({ data: { nombre: "Admin HTTP", correo: `admin-${suffix}@example.test`, passwordHash, roles: { create: { rolId: adminRole.id } } } });
    const member = await prisma.usuario.create({ data: { nombre: "Miembro HTTP", correo: `member-${suffix}@example.test`, passwordHash, roles: { create: { rolId: memberRole.id } } } });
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
        IF NEW.entidad_tipo = 'Cliente' THEN
          RAISE EXCEPTION 'Fallo de auditoría inducido para integración';
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
      DROP TRIGGER IF EXISTS fail_client_audit_integration_trigger ON auditoria_evento;
      CREATE TRIGGER fail_client_audit_integration_trigger
      BEFORE INSERT ON auditoria_evento
      FOR EACH ROW EXECUTE FUNCTION fail_client_audit_integration();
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
    await prisma.onModuleDestroy();
  }
});
