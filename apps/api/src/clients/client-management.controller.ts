import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res, StreamableFile, UseGuards } from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { createHash, randomBytes } from "node:crypto";
import * as argon2 from "argon2";
import type { Request } from "express";
import type { Response } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuditService } from "../audit.service";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { PrismaService } from "../prisma.service";
import { ClientFileStorageService } from "./client-file-storage.service";

const trim = ({ value }: { value: unknown }) => typeof value === "string" ? value.trim() : value;
const nullable = ({ value }: { value: unknown }) => typeof value === "string" ? value.trim() || null : value;
const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");

class ContactDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(160) nombre!: string;
  @Transform(trim) @IsEmail() @MaxLength(160) correo!: string;
  @Transform(nullable) @IsOptional() @IsString() @MaxLength(25) telefono?: string | null;
  @Transform(nullable) @IsOptional() @IsString() @MaxLength(120) cargo?: string | null;
}
class ContactUpdateDto {
  @Transform(trim) @IsOptional() @IsString() @IsNotEmpty() @MaxLength(160) nombre?: string;
  @Transform(trim) @IsOptional() @IsEmail() @MaxLength(160) correo?: string;
  @Transform(nullable) @IsOptional() @IsString() @MaxLength(25) telefono?: string | null;
  @Transform(nullable) @IsOptional() @IsString() @MaxLength(120) cargo?: string | null;
}
class ActiveDto { @IsBoolean() activo!: boolean; }
class NoteDto { @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(4000) contenido!: string; }
class InviteDto { @IsString() @IsNotEmpty() contactoId!: string; }
class ContactQueryDto { @IsOptional() @IsString() active?: "true" | "false"; }
class ClientFileDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(255) nombre!: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(120) mimeType!: string;
  @IsString() @IsNotEmpty() contenidoBase64!: string;
  @Transform(nullable) @IsOptional() @IsString() @MaxLength(1000) descripcion?: string | null;
}

const isAdmin = (user: AuthUser) => user.roles.includes("ADMIN");
const adminOnly = (user: AuthUser) => { if (!isAdmin(user)) throw new ForbiddenException("Esta operación requiere rol administrador"); };

@ApiTags("clients") @ApiBearerAuth() @UseGuards(AuthGuard) @Controller("clients")
export class ClientManagementController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly storage: ClientFileStorageService) {}

  private async client(id: string) {
    const client = await this.prisma.cliente.findUnique({ where: { id } });
    if (!client) throw new NotFoundException("Cliente no encontrado");
    return client;
  }
  private async contact(clientId: string, contactId: string) {
    const contact = await this.prisma.contactoCliente.findFirst({ where: { id: contactId, clienteId: clientId } });
    if (!contact) throw new NotFoundException("Contacto no encontrado para esta empresa");
    return contact;
  }

  @Get(":id/contacts")
  async contacts(@Param("id", new ParseUUIDPipe()) clientId: string, @Query() query: ContactQueryDto) {
    await this.client(clientId);
    return { data: await this.prisma.contactoCliente.findMany({ where: { clienteId: clientId, ...(query.active === undefined ? {} : { activo: query.active === "true" }) }, orderBy: [{ activo: "desc" }, { nombre: "asc" }] }) };
  }

  @Post(":id/contacts")
  async createContact(@Param("id", new ParseUUIDPipe()) clientId: string, @Body() body: ContactDto, @Req() req: Request & { user: AuthUser }) {
    adminOnly(req.user); await this.client(clientId);
    const data = { ...body, correo: body.correo.toLowerCase() };
    return this.prisma.$transaction(async tx => {
      const contact = await tx.contactoCliente.create({ data: { ...data, clienteId: clientId } });
      await this.audit.record(req.user.id, "CREATE_CONTACT", "Cliente", clientId, { contactoId: contact.id }, tx);
      return contact;
    });
  }

  @Patch(":id/contacts/:contactId")
  async updateContact(@Param("id", new ParseUUIDPipe()) clientId: string, @Param("contactId", new ParseUUIDPipe()) contactId: string, @Body() body: ContactUpdateDto, @Req() req: Request & { user: AuthUser }) {
    adminOnly(req.user); await this.contact(clientId, contactId);
    const data = Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
    if (!Object.keys(data).length) throw new BadRequestException("Indica al menos un campo para actualizar");
    if (typeof data.correo === "string") data.correo = data.correo.toLowerCase();
    return this.prisma.$transaction(async tx => {
      const contact = await tx.contactoCliente.update({ where: { id: contactId }, data });
      await this.audit.record(req.user.id, "UPDATE_CONTACT", "Cliente", clientId, { contactoId: contactId, ...data }, tx);
      return contact;
    });
  }

  @Patch(":id/contacts/:contactId/status")
  async statusContact(@Param("id", new ParseUUIDPipe()) clientId: string, @Param("contactId", new ParseUUIDPipe()) contactId: string, @Body() body: ActiveDto, @Req() req: Request & { user: AuthUser }) {
    adminOnly(req.user); await this.contact(clientId, contactId);
    return this.prisma.$transaction(async tx => {
      const contact = await tx.contactoCliente.update({ where: { id: contactId }, data: body });
      await this.audit.record(req.user.id, "STATUS_CONTACT", "Cliente", clientId, { contactoId: contactId, ...body }, tx);
      return contact;
    });
  }

  @Get(":id/notes")
  async notes(@Param("id", new ParseUUIDPipe()) clientId: string) {
    await this.client(clientId);
    return { data: await this.prisma.observacionCliente.findMany({ where: { clienteId: clientId }, include: { autor: { select: { id: true, nombre: true } } }, orderBy: { createdAt: "desc" } }) };
  }

  @Post(":id/notes")
  async createNote(@Param("id", new ParseUUIDPipe()) clientId: string, @Body() body: NoteDto, @Req() req: Request & { user: AuthUser }) {
    await this.client(clientId);
    return this.prisma.$transaction(async tx => {
      const note = await tx.observacionCliente.create({ data: { clienteId: clientId, autorId: req.user.id, contenido: body.contenido } });
      await this.audit.record(req.user.id, "CREATE_NOTE", "Cliente", clientId, { observacionId: note.id }, tx);
      return note;
    });
  }

  @Patch(":id/notes/:noteId")
  async updateNote(@Param("id", new ParseUUIDPipe()) clientId: string, @Param("noteId", new ParseUUIDPipe()) noteId: string, @Body() body: NoteDto, @Req() req: Request & { user: AuthUser }) {
    const note = await this.prisma.observacionCliente.findFirst({ where: { id: noteId, clienteId: clientId } });
    if (!note) throw new NotFoundException("Observación no encontrada para esta empresa");
    if (!isAdmin(req.user) && note.autorId !== req.user.id) throw new ForbiddenException("Solo el autor o un administrador puede editar la observación");
    return this.prisma.$transaction(async tx => {
      const updated = await tx.observacionCliente.update({ where: { id: noteId }, data: { contenido: body.contenido } });
      await this.audit.record(req.user.id, "UPDATE_NOTE", "Cliente", clientId, { observacionId: noteId }, tx);
      return updated;
    });
  }

  @Get(":id/files")
  async files(@Param("id", new ParseUUIDPipe()) clientId: string) {
    await this.client(clientId);
    const files = await this.prisma.archivoCliente.findMany({ where: { clienteId: clientId }, include: { archivo: { select: { id: true, nombreOriginal: true, mimeType: true, tamanoBytes: true, createdAt: true } } }, orderBy: { createdAt: "desc" } });
    return { data: files.map((file) => ({ ...file, archivo: { ...file.archivo, tamanoBytes: file.archivo.tamanoBytes.toString() } })) };
  }

  @Post(":id/files")
  async uploadFile(@Param("id", new ParseUUIDPipe()) clientId: string, @Body() body: ClientFileDto, @Req() req: Request & { user: AuthUser }) {
    adminOnly(req.user); await this.client(clientId);
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(body.contenidoBase64) || body.contenidoBase64.length % 4 === 1) throw new BadRequestException("Contenido de archivo inválido");
    const bytes = Buffer.from(body.contenidoBase64, "base64");
    const stored = await this.storage.save(bytes, body.nombre, body.mimeType);
    try {
      return await this.prisma.$transaction(async tx => {
        const file = await tx.archivo.create({ data: { uploadedById: req.user.id, bucket: "client-local", storageKey: stored.key, nombreOriginal: stored.originalName, mimeType: body.mimeType, tamanoBytes: BigInt(bytes.length), estado: "READY" } });
        const link = await tx.archivoCliente.create({ data: { clienteId: clientId, archivoId: file.id, descripcion: body.descripcion } });
        await this.audit.record(req.user.id, "UPLOAD_CLIENT_FILE", "Cliente", clientId, { archivoId: file.id }, tx);
        return { id: link.id, archivo: { id: file.id, nombreOriginal: file.nombreOriginal, mimeType: file.mimeType, tamanoBytes: file.tamanoBytes.toString() } };
      });
    } catch (error) { await this.storage.remove(stored.key); throw error; }
  }

  @Get(":id/files/:fileId/download")
  async downloadFile(@Param("id", new ParseUUIDPipe()) clientId: string, @Param("fileId", new ParseUUIDPipe()) fileId: string, @Res({ passthrough: true }) response: Response) {
    const attachment = await this.prisma.archivoCliente.findFirst({ where: { id: fileId, clienteId: clientId }, include: { archivo: true } });
    if (!attachment) throw new NotFoundException("Archivo no encontrado para esta empresa");
    const content = await this.storage.read(attachment.archivo.storageKey);
    response.setHeader("Content-Type", attachment.archivo.mimeType);
    response.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(attachment.archivo.nombreOriginal)}`);
    return new StreamableFile(content);
  }

  @Get(":id/invitations")
  async invitations(@Param("id", new ParseUUIDPipe()) clientId: string) {
    await this.client(clientId);
    return { data: await this.prisma.invitacionCliente.findMany({ where: { clienteId: clientId }, include: { contacto: { select: { id: true, nombre: true, correo: true } }, creadoPor: { select: { id: true, nombre: true } } }, orderBy: { createdAt: "desc" } }) };
  }

  @Post(":id/invitations")
  async createInvitation(@Param("id", new ParseUUIDPipe()) clientId: string, @Body() body: InviteDto, @Req() req: Request & { user: AuthUser }) {
    adminOnly(req.user); const contact = await this.contact(clientId, body.contactoId);
    if (!contact.activo) throw new BadRequestException("No se puede invitar a un contacto inactivo");
    const token = randomBytes(32).toString("base64url");
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const invitation = await this.prisma.$transaction(async tx => {
      const item = await tx.invitacionCliente.create({ data: { clienteId: clientId, contactoId: contact.id, creadoPorId: req.user.id, tokenHash: hashToken(token), codigoHash: await argon2.hash(code), expiresAt } });
      await this.audit.record(req.user.id, "CREATE_INVITATION", "Cliente", clientId, { invitacionId: item.id, contactoId: contact.id, expiresAt: expiresAt.toISOString() }, tx);
      return item;
    });
    return { id: invitation.id, expiresAt, activationToken: token, activationCode: code, delivery: "NOT_CONFIGURED" as const };
  }

  @Patch(":id/invitations/:invitationId/revoke")
  async revokeInvitation(@Param("id", new ParseUUIDPipe()) clientId: string, @Param("invitationId", new ParseUUIDPipe()) invitationId: string, @Req() req: Request & { user: AuthUser }) {
    adminOnly(req.user);
    const invitation = await this.prisma.invitacionCliente.findFirst({ where: { id: invitationId, clienteId: clientId } });
    if (!invitation) throw new NotFoundException("Invitación no encontrada para esta empresa");
    if (invitation.usedAt || invitation.revokedAt) throw new BadRequestException("La invitación ya no se puede revocar");
    return this.prisma.$transaction(async tx => {
      const item = await tx.invitacionCliente.update({ where: { id: invitationId }, data: { revokedAt: new Date() } });
      await this.audit.record(req.user.id, "REVOKE_INVITATION", "Cliente", clientId, { invitacionId: invitationId }, tx);
      return item;
    });
  }
}
