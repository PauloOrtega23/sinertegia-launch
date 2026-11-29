import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { Request } from "express";
import { PrismaService } from "../prisma.service";

export type ClientSession = { accountId: string; clienteId: string; contactoId: string };
@Injectable()
export class ClientAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request & { clientSession?: ClientSession }>();
    const [scheme, token] = (request.headers.authorization ?? "").split(" ");
    if (scheme !== "Bearer" || !token) throw new UnauthorizedException();
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; kind?: string; clienteId?: string; version?: number }>(token);
      if (payload.kind !== "CLIENT" || !payload.clienteId) throw new UnauthorizedException();
      const account = await this.prisma.cuentaCliente.findFirst({ where: { id: payload.sub, clienteId: payload.clienteId, activo: true, cliente: { activo: true }, contacto: { activo: true } } });
      if (!account || payload.version !== account.sessionVersion) throw new UnauthorizedException();
      request.clientSession = { accountId: account.id, clienteId: account.clienteId, contactoId: account.contactoId };
      return true;
    } catch { throw new UnauthorizedException("Sesión de cliente no válida o expirada"); }
  }
}
