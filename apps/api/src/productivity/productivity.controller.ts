import { Controller, ForbiddenException, Get, Query, Req, UseGuards } from "@nestjs/common";
import { IsIn, IsOptional, IsUUID } from "class-validator";
import type { Request } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { PrismaService } from "../prisma.service";

class ProductivityQueryDto {
  @IsOptional() @IsIn(["week", "month", "year"]) period?: "week" | "month" | "year";
  @IsOptional() @IsUUID() projectId?: string;
}

function periodStart(period: "week" | "month" | "year", now = new Date()) {
  if (period === "year") return new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  if (period === "month") return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const day = now.getUTCDay() || 7;
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day + 1));
}

@ApiTags("productivity")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller("productivity")
export class ProductivityController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async report(@Query() query: ProductivityQueryDto, @Req() req: Request & { user: AuthUser }) {
    const period = query.period ?? "month";
    const admin = req.user.roles.includes("ADMIN");
    const ledProjects = admin ? undefined : await this.prisma.proyecto.findMany({ where: { responsableId: req.user.id }, select: { id: true } });
    if (!admin && !ledProjects?.length) throw new ForbiddenException("La productividad está disponible para ADMIN y responsables principales");
    if (!admin && query.projectId && !ledProjects!.some(project => project.id === query.projectId)) throw new ForbiddenException("El proyecto está fuera de tu responsabilidad");
    const projectIds = query.projectId ? [query.projectId] : ledProjects?.map(project => project.id);
    const where = { completedAt: { gte: periodStart(period) }, ...(projectIds ? { proyectoId: { in: projectIds } } : {}) };
    const contributions = await this.prisma.contribucionProductividad.findMany({
      where,
      include: { usuario: { select: { id: true, nombre: true } }, proyecto: { select: { id: true, nombre: true } }, tarea: { select: { id: true, titulo: true } } },
      orderBy: { completedAt: "desc" },
    });
    const people = new Map<string, { usuario: { id: string; nombre: string }; total: number; responsable: number; colaborador: number }>();
    for (const contribution of contributions) {
      const entry = people.get(contribution.usuarioId) ?? { usuario: contribution.usuario, total: 0, responsable: 0, colaborador: 0 };
      entry.total += 1;
      if (contribution.rol === "RESPONSABLE") entry.responsable += 1; else entry.colaborador += 1;
      people.set(contribution.usuarioId, entry);
    }
    return {
      period,
      start: periodStart(period),
      totalTasks: new Set(contributions.map(item => item.tareaId)).size,
      contributors: [...people.values()].sort((a, b) => b.total - a.total || a.usuario.nombre.localeCompare(b.usuario.nombre)),
      contributions,
    };
  }
}
