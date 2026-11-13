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
if (!["localhost", "127.0.0.1"].includes(databaseUrl.hostname) || databaseUrl.port !== "56532" || databaseUrl.pathname !== "/sinertegia_test") {
  throw new Error("La prueba solo permite localhost:56532/sinertegia_test.");
}
if (!["localhost", "127.0.0.1"].includes(apiUrl.hostname) || apiUrl.port !== "4010") {
  throw new Error("La prueba solo permite la API aislada localhost:4010.");
}
process.env.DATABASE_URL = testDatabaseUrl;

const request = (path: string, init: RequestInit = {}) => fetch(`${baseUrl}/api/v1${path}`, init);
const post = (path: string, body: unknown) => request(path, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

test("HTTP Auth: login, rotación, concurrencia, revocación y recuperación", async () => {
  const prisma = new PrismaService();
  await prisma.$connect();
  const suffix = randomUUID();
  const correo = `auth-${suffix}@example.test`;
  const password = "Integration-auth-only-2026!";
  let userId: string | undefined;

  try {
    const role = await prisma.rol.upsert({
      where: { codigo: "INTEGRANTE" },
      update: {},
      create: { codigo: "INTEGRANTE", nombre: "Integrante de integración" },
    });
    const user = await prisma.usuario.create({
      data: {
        nombre: "Auth Integración",
        correo,
        passwordHash: await argon2.hash(password),
        roles: { create: { rolId: role.id } },
      },
    });
    userId = user.id;

    assert.equal((await post("/auth/login", { correo, password: "incorrecta" })).status, 401);
    const login = await post("/auth/login", { correo, password });
    assert.equal(login.status, 201);
    const first = await login.json() as { accessToken: string; refreshToken: string };
    assert.equal((await request("/auth/me", { headers: { Authorization: `Bearer ${first.accessToken}` } })).status, 200);

    const rotation = await post("/auth/refresh", { refreshToken: first.refreshToken });
    assert.equal(rotation.status, 201);
    const rotated = await rotation.json() as { refreshToken: string };
    assert.equal((await post("/auth/refresh", { refreshToken: first.refreshToken })).status, 401, "un refresh token rotado no se reutiliza");

    const concurrentLogin = await post("/auth/login", { correo, password });
    const concurrentSession = await concurrentLogin.json() as { refreshToken: string };
    const concurrent = await Promise.all([
      post("/auth/refresh", { refreshToken: concurrentSession.refreshToken }),
      post("/auth/refresh", { refreshToken: concurrentSession.refreshToken }),
    ]);
    assert.deepEqual(concurrent.map(response => response.status).sort(), [201, 401], "solo una renovación concurrente debe consumir la sesión");

    assert.equal((await post("/auth/logout", { refreshToken: rotated.refreshToken })).status, 201);
    assert.equal((await post("/auth/refresh", { refreshToken: rotated.refreshToken })).status, 401, "logout debe revocar la sesión");
    assert.equal((await request("/auth/me")).status, 401);
    const unknownRecovery=await post("/auth/password/forgot",{correo:`unknown-${suffix}@example.test`});assert.equal(unknownRecovery.status,201);assert.equal("testToken" in (await unknownRecovery.json() as Record<string,unknown>),false,"no se enumera una cuenta inexistente");
    const activeBeforeReset=await post("/auth/login",{correo,password});const activeSession=await activeBeforeReset.json() as {refreshToken:string};
    const recovery=await post("/auth/password/forgot",{correo});assert.equal(recovery.status,201);const recoveryBody=await recovery.json() as {accepted:boolean;testToken:string};assert.equal(recoveryBody.accepted,true);assert.ok(recoveryBody.testToken);
    const newPassword="Integration-auth-reset-2026!";const reset=await post("/auth/password/reset",{token:recoveryBody.testToken,password:newPassword});assert.equal(reset.status,201);assert.equal((await reset.json()as{reset:boolean}).reset,true);
    const reused=await post("/auth/password/reset",{token:recoveryBody.testToken,password:newPassword});assert.equal(reused.status,201);assert.equal((await reused.json()as{reset:boolean}).reset,false,"el enlace es de un solo uso");assert.equal((await post("/auth/refresh",{refreshToken:activeSession.refreshToken})).status,401,"el cambio revoca sesiones activas");assert.equal((await post("/auth/login",{correo,password})).status,401);assert.equal((await post("/auth/login",{correo,password:newPassword})).status,201);
  } finally {
    if (userId) {
      await prisma.auditoriaEvento.deleteMany({where:{actorId:userId}});
      await prisma.recuperacionPassword.deleteMany({where:{usuarioId:userId}});
      await prisma.sesion.deleteMany({ where: { usuarioId: userId } });
      await prisma.usuarioRol.deleteMany({ where: { usuarioId: userId } });
      await prisma.usuario.delete({ where: { id: userId } });
    }
    await prisma.onModuleDestroy();
  }
});
