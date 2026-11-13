import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { BadRequestException, PayloadTooLargeException } from "@nestjs/common";
import { ClientFileStorageService } from "./client-file-storage.service";

test("almacenamiento privado valida tipo y tamaño y conserva el contenido", async () => {
  const directory = await mkdtemp(join(tmpdir(), "sinertegia-client-files-"));
  const previousPath = process.env.CLIENT_STORAGE_LOCAL_PATH;
  const previousTypes = process.env.CLIENT_STORAGE_ALLOWED_MIME_TYPES;
  process.env.CLIENT_STORAGE_LOCAL_PATH = directory;
  process.env.CLIENT_STORAGE_ALLOWED_MIME_TYPES = "text/plain";

  try {
    const storage = new ClientFileStorageService();
    const stored = await storage.save(Buffer.from("contenido privado"), "../prueba.txt", "text/plain");

    assert.equal(stored.originalName, "prueba.txt");
    assert.equal((await storage.read(stored.key)).toString(), "contenido privado");
    assert.equal((await readFile(join(directory, stored.key))).toString(), "contenido privado");

    await assert.rejects(
      () => storage.save(Buffer.from("<html>"), "riesgo.html", "text/html"),
      (error: unknown) => error instanceof BadRequestException && error.getStatus() === 400,
    );
    await assert.rejects(
      () => storage.save(Buffer.alloc(10 * 1024 * 1024 + 1), "grande.txt", "text/plain"),
      (error: unknown) => error instanceof PayloadTooLargeException && error.getStatus() === 413,
    );
  } finally {
    if (previousPath === undefined) delete process.env.CLIENT_STORAGE_LOCAL_PATH;
    else process.env.CLIENT_STORAGE_LOCAL_PATH = previousPath;
    if (previousTypes === undefined) delete process.env.CLIENT_STORAGE_ALLOWED_MIME_TYPES;
    else process.env.CLIENT_STORAGE_ALLOWED_MIME_TYPES = previousTypes;
    await rm(directory, { recursive: true, force: true });
  }
});

