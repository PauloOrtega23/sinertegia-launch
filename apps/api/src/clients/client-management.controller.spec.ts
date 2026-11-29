import "reflect-metadata";
import assert from "node:assert/strict";
import test from "node:test";
import { ClientManagementController } from "./client-management.controller";

const clientId = "5f66f896-7b98-4c49-a624-08e8095cd606";

test("listado de archivos convierte BigInt a una respuesta JSON serializable", async () => {
  const prisma = {
    cliente: { findUnique: async () => ({ id: clientId }) },
    archivoCliente: {
      findMany: async () => [{
        id: "6f66f896-7b98-4c49-a624-08e8095cd606",
        clienteId: clientId,
        archivoId: "7f66f896-7b98-4c49-a624-08e8095cd606",
        descripcion: null,
        createdAt: new Date("2026-11-06T00:00:00.000Z"),
        archivo: {
          id: "7f66f896-7b98-4c49-a624-08e8095cd606",
          nombreOriginal: "documento.pdf",
          mimeType: "application/pdf",
          tamanoBytes: 2048n,
          createdAt: new Date("2026-11-06T00:00:00.000Z"),
        },
      }],
    },
  };
  const controller = new ClientManagementController(prisma as never, {} as never, {} as never);

  const result = await controller.files(clientId);

  assert.equal(result.data[0].archivo.tamanoBytes, "2048");
  assert.doesNotThrow(() => JSON.stringify(result));
});

