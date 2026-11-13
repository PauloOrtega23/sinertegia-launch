import assert from "node:assert/strict";
import test from "node:test";
import { DeliverablesController } from "./deliverables.controller";

test("elimina el archivo físico si falla la transacción de una versión", async () => {
  const removed: string[] = [];
  const prisma = {
    entregable: {
      findFirst: async () => ({
        id: "30000000-0000-4000-8000-000000000001",
        proyecto: {
          id: "30000000-0000-4000-8000-000000000002",
          nombre: "Proyecto",
          responsableId: "30000000-0000-4000-8000-000000000003",
          cliente: { nombre: "Empresa" },
        },
        tarea: null,
        creadoPor: { id: "30000000-0000-4000-8000-000000000003", nombre: "Responsable" },
        versiones: [],
      }),
    },
    $transaction: async () => { throw new Error("fallo de auditoría simulado"); },
  };
  const storage = {
    save: async () => ({
      key: "deliverables/test-object",
      originalName: "entregable.txt",
    }),
    remove: async (key: string) => { removed.push(key); },
  };
  const controller = new DeliverablesController(prisma as never, {} as never, storage as never);

  await assert.rejects(
    controller.version(
      "30000000-0000-4000-8000-000000000001",
      {
        nombre: "entregable.txt",
        mimeType: "text/plain",
        contenidoBase64: Buffer.from("contenido").toString("base64"),
      },
      { user: { id: "30000000-0000-4000-8000-000000000003", roles: ["INTEGRANTE"], puedeCrearProyectos: false } } as never,
    ),
    /fallo de auditoría simulado/,
  );
  assert.deepEqual(removed, ["deliverables/test-object"]);
});
