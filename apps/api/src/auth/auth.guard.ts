import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { Request } from "express";
import { PrismaService } from "../prisma.service";

export type AuthUser = { id: string; nombre: string; correo: string; roles: string[]; puedeCrearProyectos: boolean };
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const [scheme, token] = (req.headers.authorization ?? "").split(" ");
    if (scheme !== "Bearer" || !token) throw new UnauthorizedException();
    try {
      const payload = await this.jwt.verifyAsync<{sub: string}>(token);
      const user = await this.prisma.usuario.findUnique({ where: { id: payload.sub },
        include: { roles: { include: { rol: true } } } });
      if (!user?.activo) throw new UnauthorizedException();
      req.user = { id: user.id, nombre: user.nombre, correo: user.correo,
        roles: user.roles.map(r => r.rol.codigo), puedeCrearProyectos: user.puedeCrearProyectos };
      return true;
    } catch { throw new UnauthorizedException("Sesión no válida o expirada"); }
  }
}
