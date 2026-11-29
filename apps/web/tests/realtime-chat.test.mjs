import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

test("el chat conserva el texto hasta recibir confirmación de persistencia", () => {
  const source = readFileSync(resolve(import.meta.dirname, "../app/components/realtime-chat.tsx"), "utf8");
  const failureGuard = source.indexOf("if(!ack.ok)");
  const reset = source.indexOf("formElement.reset()");
  assert.ok(failureGuard >= 0, "debe manejar el rechazo del servidor");
  assert.ok(reset > failureGuard, "debe limpiar el formulario sólo después del acuse exitoso");
  assert.doesNotMatch(source, /event\.currentTarget\.reset\(\)/);
});
