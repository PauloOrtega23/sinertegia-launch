import { Injectable, UnauthorizedException } from "@nestjs/common";
import { randomBytes, randomUUID } from "crypto";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import { PrismaService } from "../prisma.service";

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}
  private issueSession(usuarioId: string) {
    const id = randomUUID();
    const secret = randomBytes(48).toString("base64url");
    return { id, secret, refreshToken: `${id}.${secret}`, expiresAt: new Date(Date.now() + 1_209_600_000) };
  }
  async login(correo: string, password: string) {
    const user = await this.prisma.usuario.findUnique({ where: { correo: correo.trim().toLowerCase() }, include: { roles: { include: { rol: true } } } });
    if (!user || !user.activo || !(await argon2.verify(user.passwordHash, password))) throw new UnauthorizedException("Credenciales inválidas");
    const session = this.issueSession(user.id);
    await this.prisma.sesion.create({ data: { id: session.id, usuarioId: user.id, refreshTokenHash: await argon2.hash(session.secret), expiresAt: session.expiresAt } });
    const roles = user.roles.map(item => item.rol.codigo);
    return { accessToken: await this.jwt.signAsync({ sub: user.id, roles }), refreshToken: session.refreshToken, tokenType: "Bearer", expiresIn: 900, user: { id: user.id, nombre: user.nombre, correo: user.correo, roles } };
  }
  async refresh(refreshToken: string) {
    const [id, secret] = refreshToken.split(".");
    if (!id || !secret) throw new UnauthorizedException("Sesión no válida o expirada");
    const existing = await this.prisma.sesion.findUnique({ where: { id }, include: { usuario: { include: { roles: { include: { rol: true } } } } } });
    if (!existing || existing.revokedAt || existing.expiresAt <= new Date() || !existing.usuario.activo || !(await argon2.verify(existing.refreshTokenHash, secret))) throw new UnauthorizedException("Sesión no válida o expirada");
    const session = this.issueSession(existing.usuarioId);
    await this.prisma.$transaction([this.prisma.sesion.update({ where: { id }, data: { revokedAt: new Date(), lastUsedAt: new Date() } }), this.prisma.sesion.create({ data: { id: session.id, usuarioId: existing.usuarioId, refreshTokenHash: await argon2.hash(session.secret), expiresAt: session.expiresAt } })]);
    const roles = existing.usuario.roles.map(item => item.rol.codigo);
    return { accessToken: await this.jwt.signAsync({ sub: existing.usuarioId, roles }), refreshToken: session.refreshToken, tokenType: "Bearer", expiresIn: 900 };
  }
  async logout(refreshToken: string) {
    const [id, secret] = refreshToken.split(".");
    if (!id || !secret) return;
    const session = await this.prisma.sesion.findUnique({ where: { id } });
    if (session && !session.revokedAt && await argon2.verify(session.refreshTokenHash, secret)) await this.prisma.sesion.update({ where: { id }, data: { revokedAt: new Date() } });
  }
}
