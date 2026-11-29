import assert from "node:assert/strict";
import { test } from "node:test";
import { ServiceUnavailableException } from "@nestjs/common";
import { Prisma } from "./generated/prisma/client";
import { HealthController } from "./health.controller";

type CountDelegate = { count: () => Promise<number> };

function prismaMock(overrides: Partial<Record<string, CountDelegate>> = {}) {
  const delegate = (): CountDelegate => ({ count: async () => 0 });
  return {
    usuario: delegate(),
    conversacionChat: delegate(),
    reunion: delegate(),
    respuestaEntregable: delegate(),
    recuperacionPasswordCliente: delegate(),
    sesionCliente: delegate(),
    ...overrides,
  };
}

test("readiness responde OK cuando la base y dependencias críticas están disponibles", async () => {
  const controller = new HealthController(prismaMock() as never);

  assert.deepEqual(await controller.ready(), {
    status: "ok",
    service: "sinertegia-api",
    version: "0.1.0",
    database: "ready",
  });
});

test("readiness informa indisponibilidad cuando falla la conexión", async () => {
  const controller = new HealthController(prismaMock({
    usuario: { count: async () => { throw new Error("connection refused"); } },
  }) as never);

  await assert.rejects(
    controller.ready(),
    (error: unknown) => error instanceof ServiceUnavailableException &&
      error.message === "La base de datos no está disponible para la API.",
  );
});

test("readiness distingue un esquema incompleto", async () => {
  const schemaError = new Prisma.PrismaClientKnownRequestError("missing table", {
    code: "P2021",
    clientVersion: "7.0.0",
  });
  const controller = new HealthController(prismaMock({
    sesionCliente: { count: async () => { throw schemaError; } },
  }) as never);

  await assert.rejects(
    controller.ready(),
    (error: unknown) => error instanceof ServiceUnavailableException &&
      error.message.includes("esquema de la base de datos no está actualizado"),
  );
});

test("readiness consulta explícitamente la tabla de sesiones cliente", async () => {
  let calls = 0;
  const controller = new HealthController(prismaMock({
    sesionCliente: { count: async () => { calls += 1; return 0; } },
  }) as never);

  await controller.ready();

  assert.equal(calls, 1);
});
