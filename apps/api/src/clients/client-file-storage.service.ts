import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException, PayloadTooLargeException } from "@nestjs/common";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";

const maximumBytes = 10 * 1024 * 1024;
const defaultAllowedMimeTypes = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
];

@Injectable()
export class ClientFileStorageService {
  private readonly root = resolve(process.env.CLIENT_STORAGE_LOCAL_PATH ?? join(process.cwd(), ".data", "client-files"));
  private readonly allowedMimeTypes = new Set(
    (process.env.CLIENT_STORAGE_ALLOWED_MIME_TYPES?.split(",") ?? defaultAllowedMimeTypes)
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
  );

  async save(content: Buffer, originalName: string, mimeType: string) {
    if (!content.length) throw new BadRequestException("El archivo no contiene datos");
    if (!this.allowedMimeTypes.has(mimeType.trim().toLowerCase())) {
      throw new BadRequestException("El tipo de archivo no esta permitido");
    }
    if (content.length > maximumBytes) throw new PayloadTooLargeException("El archivo supera el límite local de 10 MB");
    const key = randomUUID();
    await mkdir(this.root, { recursive: true });
    await writeFile(this.path(key), content, { flag: "wx" });
    return { key, originalName: basename(originalName).slice(0, 255) || "archivo" };
  }

  async read(key: string) {
    try { return await readFile(this.path(key)); }
    catch { throw new NotFoundException("El archivo privado no está disponible en el almacenamiento local"); }
  }

  async remove(key: string) { await rm(this.path(key), { force: true }); }
  private path(key: string) { if (!/^[a-f0-9-]{36}$/i.test(key)) throw new InternalServerErrorException("Clave de almacenamiento inválida"); return join(this.root, key); }
}
