import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import * as argon2 from "argon2";
import { PrismaService } from "../prisma.service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const baseUrl = process.env.TEST_API_BASE_URL;
if (!testDatabaseUrl || !baseUrl) {
  throw new Error("TEST_DATABASE_URL y TEST_API_BASE_URL son obligatorias.");
}
const databaseUrl = new URL(testDatabaseUrl);
const apiUrl = new URL(baseUrl);
if (
  !["localhost", "127.0.0.1"].includes(databaseUrl.hostname) ||
  databaseUrl.port !== "56532" ||
  databaseUrl.pathname !== "/sinertegia_test" ||
  !["localhost", "127.0.0.1"].includes(apiUrl.hostname) ||
  apiUrl.port !== "4010"
) {
  throw new Error("La prueba solo admite PostgreSQL QA :56532 y API aislada :4010.");
}
process.env.DATABASE_URL = testDatabaseUrl;

type MobileSession = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresIn: number;
};

const request = (path: string, init: RequestInit = {}) =>
  fetch(`${baseUrl}/api/v1${path}`, init);
const post = (path: string, body: unknown) =>
  request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const authorized = (path: string, accessToken: string) =>
  request(path, { headers: { Authorization: `Bearer ${accessToken}` } });

test("HTTP sesión Android: rotación, concurrencia, revocación y vencimiento absoluto", async () => {
  const prisma = new PrismaService();
  await prisma.$connect();
  const suffix = randomUUID();
  const password = "QA-Mobile-Session-2026!";
  const clientIds: string[] = [];
  const accountIds: string[] = [];

  async function createAccount(label: string) {
    const client = await prisma.cliente.create({
      data: { nombre: `QA-AUTO sesión ${label} ${suffix}` },
    });
    clientIds.push(client.id);
    const contact = await prisma.contactoCliente.create({
      data: {
        clienteId: client.id,
        nombre: `Contacto ${label}`,
        correo: `qa-mobile-${label}-${suffix}@example.test`,
      },
    });
    const account = await prisma.cuentaCliente.create({
      data: {
        clienteId: client.id,
        contactoId: contact.id,
        passwordHash: await argon2.hash(password),
      },
    });
    accountIds.push(account.id);
    return { client, contact, account };
  }

  async function login(correo: string) {
    const response = await post("/client-auth/mobile/login", { correo, password });
    const text = await response.text();
    assert.equal(response.status, 201, text);
    const session = JSON.parse(text) as MobileSession;
    assert.equal(session.expiresIn, 900);
    assert.ok(session.refreshExpiresIn > 29 * 24 * 60 * 60);
    assert.ok(session.refreshExpiresIn <= 30 * 24 * 60 * 60);
    return session;
  }

  try {
    const firstAccount = await createAccount("a");
    const secondAccount = await createAccount("b");

    const initial = await login(firstAccount.contact.correo);
    const [initialId, initialSecret] = initial.refreshToken.split(".");
    const stored = await prisma.sesionCliente.findUniqueOrThrow({
      where: { id: initialId },
    });
    assert.notEqual(stored.refreshTokenHash, initialSecret);
    assert.equal(await argon2.verify(stored.refreshTokenHash, initialSecret), true);

    const rotationResponse = await post("/client-auth/mobile/refresh", {
      refreshToken: initial.refreshToken,
    });
    assert.equal(rotationResponse.status, 201);
    const rotated = (await rotationResponse.json()) as MobileSession;
    assert.notEqual(rotated.refreshToken, initial.refreshToken);
    const [rotatedId] = rotated.refreshToken.split(".");
    const rotatedStored = await prisma.sesionCliente.findUniqueOrThrow({
      where: { id: rotatedId },
    });
    assert.equal(rotatedStored.expiresAt.getTime(), stored.expiresAt.getTime());

    for (const path of [
      "/client/me",
      "/client/projects",
      "/client/requests",
      "/client/meetings",
      "/client/deliverables",
    ]) {
      assert.equal((await authorized(path, rotated.accessToken)).status, 200, path);
    }

    // Reutilizar deliberadamente la credencial anterior revoca toda la familia.
    assert.equal(
      (await post("/client-auth/mobile/refresh", { refreshToken: initial.refreshToken })).status,
      401,
    );
    assert.equal(
      (await post("/client-auth/mobile/refresh", { refreshToken: rotated.refreshToken })).status,
      401,
    );

    // Dos refresh simultáneos consumen una sola vez la credencial. La sesión
    // ganadora permanece utilizable; Android evita este caso mediante Mutex.
    const concurrent = await login(firstAccount.contact.correo);
    const concurrentResults = await Promise.all([
      post("/client-auth/mobile/refresh", { refreshToken: concurrent.refreshToken }),
      post("/client-auth/mobile/refresh", { refreshToken: concurrent.refreshToken }),
    ]);
    assert.deepEqual(
      concurrentResults.map((item) => item.status).sort(),
      [201, 401],
    );
    const winnerResponse = concurrentResults.find((item) => item.status === 201)!;
    const winner = (await winnerResponse.json()) as MobileSession;
    assert.equal((await authorized("/client/me", winner.accessToken)).status, 200);
    assert.equal(
      (await post("/client-auth/mobile/refresh", { refreshToken: winner.refreshToken })).status,
      201,
    );

    const logoutSession = await login(firstAccount.contact.correo);
    assert.equal(
      (await post("/client-auth/mobile/logout", { refreshToken: logoutSession.refreshToken })).status,
      201,
    );
    assert.equal(
      (await post("/client-auth/mobile/refresh", { refreshToken: logoutSession.refreshToken })).status,
      401,
    );

    const expired = await login(firstAccount.contact.correo);
    await prisma.sesionCliente.update({
      where: { id: expired.refreshToken.split(".")[0] },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });
    assert.equal(
      (await post("/client-auth/mobile/refresh", { refreshToken: expired.refreshToken })).status,
      401,
    );

    const versioned = await login(firstAccount.contact.correo);
    await prisma.cuentaCliente.update({
      where: { id: firstAccount.account.id },
      data: { sessionVersion: { increment: 1 } },
    });
    assert.equal((await authorized("/client/me", versioned.accessToken)).status, 401);
    assert.equal(
      (await post("/client-auth/mobile/refresh", { refreshToken: versioned.refreshToken })).status,
      401,
    );

    const disabled = await login(secondAccount.contact.correo);
    await prisma.cuentaCliente.update({
      where: { id: secondAccount.account.id },
      data: { activo: false },
    });
    assert.equal((await authorized("/client/me", disabled.accessToken)).status, 401);
    assert.equal(
      (await post("/client-auth/mobile/refresh", { refreshToken: disabled.refreshToken })).status,
      401,
    );
  } finally {
    await prisma.sesionCliente.deleteMany({ where: { cuentaId: { in: accountIds } } });
    await prisma.cuentaCliente.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.contactoCliente.deleteMany({ where: { clienteId: { in: clientIds } } });
    await prisma.cliente.deleteMany({ where: { id: { in: clientIds } } });
    await prisma.onModuleDestroy();
  }
});
