import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { buildRequestUpdate } from "../lib/request-update.ts";

test("ADMIN puede enviar asignación al actualizar una solicitud", () => {
  assert.deepEqual(buildRequestUpdate("IN_PROGRESS", "user-1", true), {
    estado: "IN_PROGRESS",
    asignadoAId: "user-1",
  });
  assert.deepEqual(buildRequestUpdate("PENDING", "", true), {
    estado: "PENDING",
    asignadoAId: null,
  });
});

test("INTEGRANTE nunca envía asignadoAId desde la acción web", () => {
  assert.deepEqual(buildRequestUpdate("ATTENDED", "user-1", false), { estado: "ATTENDED" });
});

test("Reuniones forma parte de las rutas autenticadas", () => {
  const proxy = readFileSync(resolve(import.meta.dirname, "..", "proxy.ts"), "utf8");
  assert.match(proxy, /"\/meetings\/:path\*"/);
});
