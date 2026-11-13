import { BadRequestException, Body, Controller, Post, UnauthorizedException } from "@nestjs/common";
import { IsEmail, IsString, IsUUID, MaxLength, MinLength } from "class-validator";
import { createHash } from "node:crypto";
import * as argon2 from "argon2";
import { ApiTags } from "@nestjs/swagger";
import { JwtService } from "@nestjs/jwt";
import { AuditService } from "../audit.service";
import { PrismaService } from "../prisma.service";

class ActivateClientDto {
  @IsString() @MinLength(20) token!: string;
  @IsString() @MinLength(6) @MaxLength(6) codigo!: string;
  @IsString() @MinLength(12) @MaxLength(128) password!: string;
}
class ClientLoginDto {
  @IsUUID() clienteId!: string;
  @IsEmail() correo!: string;
  @IsString() @MinLength(1) password!: string;
}
const tokenHash = (value: string) => createHash("sha256").update(value).digest("hex");
const invalidInvitation = () => new UnauthorizedException("Invitación inválida, usada o vencida");

@ApiTags("client-auth") @Controller("client-auth")
export class ClientAuthController {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService, private readonly audit: AuditService) {}

  @Post("activate")
  async activate(@Body() body: ActivateClientDto) {
    const invitation = await this.prisma.invitacionCliente.findUnique({ where: { tokenHash: tokenHash(body.token) }, include: { contacto: true } });
    if (!invitation || invitation.usedAt || invitation.revokedAt || invitation.expiresAt <= new Date() || !(await argon2.verify(invitation.codigoHash, body.codigo))) throw invalidInvitation();
    const account = await this.prisma.$transaction(async tx => {
      const consumed = await tx.invitacionCliente.updateMany({ where: { id: invitation.id, usedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
      if (consumed.count !== 1) throw invalidInvitation();
      const item = await tx.cuentaCliente.upsert({ where: { contactoId: invitation.contactoId }, update: { clienteId: invitation.clienteId, passwordHash: await argon2.hash(body.password), activo: true, activatedAt: new Date(), sessionVersion: { increment: 1 } }, create: { clienteId: invitation.clienteId, contactoId: invitation.contactoId, passwordHash: await argon2.hash(body.password) } });
      await this.audit.record(undefined, "ACTIVATE_CLIENT_ACCOUNT", "Cliente", invitation.clienteId, { contactoId: invitation.contactoId, invitacionId: invitation.id }, tx);
      return item;
    });
    return { accessToken: await this.jwt.signAsync({ sub: account.id, kind: "CLIENT", clienteId: account.clienteId, version: account.sessionVersion }), tokenType: "Bearer", expiresIn: 900 };
  }

  @Post("login")
  async login(@Body() body: ClientLoginDto) {
    const contact = await this.prisma.contactoCliente.findFirst({ where: { clienteId: body.clienteId, correo: body.correo.trim().toLowerCase(), activo: true }, include: { cuenta: true, cliente: true } });
    if (!contact?.cliente.activo || !contact.cuenta?.activo || !(await argon2.verify(contact.cuenta.passwordHash, body.password))) throw new UnauthorizedException("Credenciales inválidas");
    return { accessToken: await this.jwt.signAsync({ sub: contact.cuenta.id, kind: "CLIENT", clienteId: contact.clienteId, version: contact.cuenta.sessionVersion }), tokenType: "Bearer", expiresIn: 900 };
  }
}
