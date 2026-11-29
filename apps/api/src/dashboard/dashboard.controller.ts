import { Controller, Get, Query, Req, UseGuards } from "@nestjs/common";
import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, Max, Min } from "class-validator";
import type { Request } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import type { Prisma } from "../generated/prisma/client";
import { PrismaService } from "../prisma.service";

const closedTaskStates = ["COMPLETED", "CANCELLED"] as const;
const pendingRequestStates = ["PENDING", "IN_PROGRESS", "OPEN", "IN_REVIEW"] as const;
const feedSections = ["myTasks", "attentionProjects", "priorityTasks", "meetings", "requests", "activity"] as const;
type FeedSection = typeof feedSections[number];

class DashboardFeedQueryDto {
  @IsIn(feedSections) section!: FeedSection;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) page?: number;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) @Max(50) pageSize?: number;
}

const taskInclude = {
  proyecto: { select: { id: true, nombre: true } },
  responsableMiembro: { include: { usuario: { select: { id: true, nombre: true } } } },
} as const;

@ApiTags("dashboard") @ApiBearerAuth() @UseGuards(AuthGuard) @Controller("dashboard")
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  private access(user: AuthUser) {
    const isAdmin = user.roles.includes("ADMIN");
    const projectAccess = isAdmin ? {} : { miembros: { some: { usuarioId: user.id, activo: true } } };
    return {
      isAdmin,
      projectAccess,
      portfolioTaskAccess: isAdmin ? {} : { proyecto: projectAccess },
      priorityTaskAccess: isAdmin ? {} : { responsableId: user.id },
      requestAccess: isAdmin ? {} : { proyecto: projectAccess },
      eventAccess: isAdmin ? {} : { OR: [{ organizadorId: user.id }, { asistentes: { some: { usuarioId: user.id } } }] },
      activityAccess: isAdmin ? {} : { actorId: user.id },
      mineTaskAccess: { OR: [{ responsableId: user.id }, { colaboradores: { some: { usuarioId: user.id } } }] },
    };
  }

  private mexicoDay(now: Date) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(now);
    const value = (type: string) => parts.find((part) => part.type === type)?.value;
    return new Date(`${value("year")}-${value("month")}-${value("day")}T00:00:00.000Z`);
  }

  private meta(page: number, pageSize: number, total: number) {
    return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
  }

  private mapProject(project: { id: string; nombre: string; estado: string; cliente: { nombre: string }; _count: { tareas: number } }) {
    return { id: project.id, nombre: project.nombre, estado: project.estado, cliente: project.cliente.nombre, totalTareas: project._count.tareas };
  }

  private mapActivity(event: { id: string; accion: string; entidadTipo: string; entidadId: string; actor: { nombre: string } | null; createdAt: Date }) {
    return { id: event.id, accion: event.accion, entidadTipo: event.entidadTipo, entidadId: event.entidadId, actor: event.actor?.nombre ?? null, createdAt: event.createdAt };
  }

  @Get()
  async overview(@Req() req: Request & { user: AuthUser }) {
    const user = req.user;
    const access = this.access(user);
    const now = new Date();
    const nextWeek = new Date(now);
    nextWeek.setDate(nextWeek.getDate() + 7);
    const today = this.mexicoDay(now);
    const tomorrow = new Date(today); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const weekEnd = new Date(today); weekEnd.setUTCDate(weekEnd.getUTCDate() + 8);
    const openMine = { ...access.mineTaskAccess, estado: { notIn: [...closedTaskStates] } };
    const futureConfirmedMeeting = {
      estado: "CONFIRMED",
      proyecto: access.projectAccess,
      OR: [{ inicioAlternativo: { gte: now } }, { inicioAlternativo: null, inicioPropuesto: { gte: now } }],
    };
    const futureAlternativeMeeting = { estado: "CONFIRMED", proyecto: access.projectAccess, inicioAlternativo: { gte: now } };
    const futureOriginalMeeting = { estado: "CONFIRMED", proyecto: access.projectAccess, inicioAlternativo: null, inicioPropuesto: { gte: now } };

    const [
      dueTasks, attentionProjects, pendingRequests, upcomingEvents, upcomingConfirmedMeetings,
      priorityTasks, myPriorityTasks, attentionProjectRows, requestRows, eventRows, activityRows,
      alternativeMeetingRows, originalMeetingRows, totalMainTasks, completedMainTasks, leadProjects, memberProjects,
      overdue, dueToday, dueWeek, taskGroups, futureEvents, futureMeetings, activityTotal,
      priorityTaskTotal, myOpenTotal,
    ] = await Promise.all([
      this.prisma.tarea.count({ where: { ...access.portfolioTaskAccess, estado: { notIn: [...closedTaskStates] }, fechaLimite: { gte: now, lte: nextWeek } } }),
      this.prisma.proyecto.count({ where: { archivedAt: null, ...access.projectAccess, OR: [{ estado: "ON_HOLD" }, { tareas: { some: { estado: { notIn: [...closedTaskStates] }, fechaLimite: { lt: now } } } }] } }),
      this.prisma.solicitud.count({ where: { ...access.requestAccess, estado: { in: [...pendingRequestStates] } } }),
      this.prisma.evento.count({ where: { ...access.eventAccess, iniciaEn: { gte: now, lte: nextWeek } } }),
      this.prisma.reunion.count({ where: { estado: "CONFIRMED", proyecto: access.projectAccess, OR: [{ inicioAlternativo: { gte: now, lte: nextWeek } }, { inicioAlternativo: null, inicioPropuesto: { gte: now, lte: nextWeek } }] } }),
      this.prisma.tarea.findMany({ where: { ...access.priorityTaskAccess, estado: { notIn: [...closedTaskStates] } }, include: taskInclude, take: 8, orderBy: [{ fechaLimite: "asc" }, { prioridad: "desc" }, { createdAt: "asc" }] }),
      this.prisma.tarea.findMany({ where: openMine, include: taskInclude, take: 3, orderBy: [{ fechaLimite: "asc" }, { prioridad: "desc" }, { createdAt: "asc" }] }),
      this.prisma.proyecto.findMany({ where: { archivedAt: null, ...access.projectAccess, OR: [{ estado: "ON_HOLD" }, { tareas: { some: { estado: { notIn: [...closedTaskStates] }, fechaLimite: { lt: now } } } }] }, include: { cliente: { select: { nombre: true } }, _count: { select: { tareas: true } } }, take: 8, orderBy: { updatedAt: "desc" } }),
      this.prisma.solicitud.findMany({ where: { ...access.requestAccess, estado: { in: [...pendingRequestStates] } }, include: { proyecto: { select: { id: true, nombre: true } } }, take: 8, orderBy: { updatedAt: "desc" } }),
      this.prisma.evento.findMany({ where: { ...access.eventAccess, iniciaEn: { gte: now } }, include: { proyecto: { select: { id: true, nombre: true } } }, take: 8, orderBy: { iniciaEn: "asc" } }),
      this.prisma.auditoriaEvento.findMany({ where: access.activityAccess, include: { actor: { select: { nombre: true } } }, take: 8, orderBy: { createdAt: "desc" } }),
      this.prisma.reunion.findMany({ where: futureAlternativeMeeting, include: { proyecto: { select: { id: true, nombre: true } } }, take: 8, orderBy: { inicioAlternativo: "asc" } }),
      this.prisma.reunion.findMany({ where: futureOriginalMeeting, include: { proyecto: { select: { id: true, nombre: true } } }, take: 8, orderBy: { inicioPropuesto: "asc" } }),
      this.prisma.tarea.count({ where: { ...access.portfolioTaskAccess, parentId: null, estado: { not: "CANCELLED" } } }),
      this.prisma.tarea.count({ where: { ...access.portfolioTaskAccess, parentId: null, estado: "COMPLETED" } }),
      this.prisma.proyecto.count({ where: { archivedAt: null, responsableId: user.id } }),
      this.prisma.proyecto.count({ where: { archivedAt: null, responsableId: { not: user.id }, miembros: { some: { usuarioId: user.id, activo: true } } } }),
      this.prisma.tarea.count({ where: { ...openMine, fechaLimite: { lt: today } } }),
      this.prisma.tarea.count({ where: { ...openMine, fechaLimite: { gte: today, lt: tomorrow } } }),
      this.prisma.tarea.count({ where: { ...openMine, fechaLimite: { gte: tomorrow, lt: weekEnd } } }),
      this.prisma.tarea.groupBy({ by: ["estado"], where: access.mineTaskAccess, _count: { _all: true } }),
      this.prisma.evento.count({ where: { ...access.eventAccess, iniciaEn: { gte: now } } }),
      this.prisma.reunion.count({ where: futureConfirmedMeeting }),
      this.prisma.auditoriaEvento.count({ where: access.activityAccess }),
      this.prisma.tarea.count({ where: { ...access.priorityTaskAccess, estado: { notIn: [...closedTaskStates] } } }),
      this.prisma.tarea.count({ where: openMine }),
    ]);

    const meetings = [
      ...eventRows,
      ...alternativeMeetingRows.map((row) => ({ id: row.id, titulo: row.titulo, tipo: "REUNION_CLIENTE", iniciaEn: row.inicioAlternativo ?? row.inicioPropuesto, terminaEn: row.finAlternativo ?? row.finPropuesto, proyecto: row.proyecto })),
      ...originalMeetingRows.map((row) => ({ id: row.id, titulo: row.titulo, tipo: "REUNION_CLIENTE", iniciaEn: row.inicioPropuesto, terminaEn: row.finPropuesto, proyecto: row.proyecto })),
    ].sort((a, b) => new Date(a.iniciaEn).getTime() - new Date(b.iniciaEn).getTime()).slice(0, 8);
    const stateCounts: Record<string, number> = {};
    for (const group of taskGroups) stateCounts[group.estado] = group._count._all;

    return {
      generatedAt: now.toISOString(),
      scope: access.isAdmin ? "PORTFOLIO" : "PERSONAL",
      summary: { dueTasks, attentionProjects, pendingRequests, upcomingMeetings: upcomingEvents + upcomingConfirmedMeetings, totalMainTasks, completedMainTasks },
      myWork: { leadProjects, memberProjects, overdue, dueToday, dueWeek },
      myTaskDistribution: {
        pending: (stateCounts.PENDING ?? 0) + (stateCounts.ASSIGNED ?? 0),
        inProgress: stateCounts.IN_PROGRESS ?? 0,
        waiting: (stateCounts.PAUSED ?? 0) + (stateCounts.IN_REVIEW ?? 0),
        closed: (stateCounts.COMPLETED ?? 0) + (stateCounts.CANCELLED ?? 0),
      },
      feedTotals: {
        myTasks: myOpenTotal,
        attentionProjects,
        priorityTasks: priorityTaskTotal,
        meetings: futureEvents + futureMeetings,
        requests: pendingRequests,
        activity: activityTotal,
      },
      myPriorityTasks,
      priorityTasks,
      attentionProjects: attentionProjectRows.map((project) => this.mapProject(project)),
      requests: requestRows,
      meetings,
      activity: activityRows.map((event) => this.mapActivity(event)),
    };
  }

  @Get("feed")
  async feed(@Query() query: DashboardFeedQueryDto, @Req() req: Request & { user: AuthUser }) {
    const access = this.access(req.user);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const skip = (page - 1) * pageSize;
    const now = new Date();
    const finish = (data: unknown[], total: number) => ({ section: query.section, data, meta: this.meta(page, pageSize, total) });

    if (query.section === "myTasks" || query.section === "priorityTasks") {
      const where = { ...(query.section === "myTasks" ? access.mineTaskAccess : access.priorityTaskAccess), estado: { notIn: [...closedTaskStates] } };
      const [data, total] = await Promise.all([
        this.prisma.tarea.findMany({ where, include: taskInclude, orderBy: [{ fechaLimite: "asc" }, { prioridad: "desc" }, { createdAt: "asc" }], skip, take: pageSize }),
        this.prisma.tarea.count({ where }),
      ]);
      return finish(data, total);
    }
    if (query.section === "attentionProjects") {
      const where: Prisma.ProyectoWhereInput = { archivedAt: null, ...access.projectAccess, OR: [{ estado: "ON_HOLD" }, { tareas: { some: { estado: { notIn: [...closedTaskStates] }, fechaLimite: { lt: now } } } }] };
      const [rows, total] = await Promise.all([
        this.prisma.proyecto.findMany({ where, include: { cliente: { select: { nombre: true } }, _count: { select: { tareas: true } } }, orderBy: { updatedAt: "desc" }, skip, take: pageSize }),
        this.prisma.proyecto.count({ where }),
      ]);
      return finish(rows.map((row) => this.mapProject(row)), total);
    }
    if (query.section === "requests") {
      const where = { ...access.requestAccess, estado: { in: [...pendingRequestStates] } };
      const [data, total] = await Promise.all([
        this.prisma.solicitud.findMany({ where, include: { proyecto: { select: { id: true, nombre: true } } }, orderBy: { updatedAt: "desc" }, skip, take: pageSize }),
        this.prisma.solicitud.count({ where }),
      ]);
      return finish(data, total);
    }
    if (query.section === "activity") {
      const [rows, total] = await Promise.all([
        this.prisma.auditoriaEvento.findMany({ where: access.activityAccess, include: { actor: { select: { nombre: true } } }, orderBy: { createdAt: "desc" }, skip, take: pageSize }),
        this.prisma.auditoriaEvento.count({ where: access.activityAccess }),
      ]);
      return finish(rows.map((row) => this.mapActivity(row)), total);
    }

    const eventWhere = { ...access.eventAccess, iniciaEn: { gte: now } };
    const meetingWhere = { estado: "CONFIRMED", proyecto: access.projectAccess, OR: [{ inicioAlternativo: { gte: now } }, { inicioAlternativo: null, inicioPropuesto: { gte: now } }] };
    const alternativeWhere = { estado: "CONFIRMED", proyecto: access.projectAccess, inicioAlternativo: { gte: now } };
    const originalWhere = { estado: "CONFIRMED", proyecto: access.projectAccess, inicioAlternativo: null, inicioPropuesto: { gte: now } };
    const fetchLimit = page * pageSize;
    const [events, alternativeMeetings, originalMeetings, eventTotal, meetingTotal] = await Promise.all([
      this.prisma.evento.findMany({ where: eventWhere, include: { proyecto: { select: { id: true, nombre: true } } }, orderBy: { iniciaEn: "asc" }, take: fetchLimit }),
      this.prisma.reunion.findMany({ where: alternativeWhere, include: { proyecto: { select: { id: true, nombre: true } } }, orderBy: { inicioAlternativo: "asc" }, take: fetchLimit }),
      this.prisma.reunion.findMany({ where: originalWhere, include: { proyecto: { select: { id: true, nombre: true } } }, orderBy: { inicioPropuesto: "asc" }, take: fetchLimit }),
      this.prisma.evento.count({ where: eventWhere }),
      this.prisma.reunion.count({ where: meetingWhere }),
    ]);
    const merged = [
      ...events,
      ...alternativeMeetings.map((row) => ({ id: row.id, titulo: row.titulo, tipo: "REUNION_CLIENTE", iniciaEn: row.inicioAlternativo ?? row.inicioPropuesto, terminaEn: row.finAlternativo ?? row.finPropuesto, proyecto: row.proyecto })),
      ...originalMeetings.map((row) => ({ id: row.id, titulo: row.titulo, tipo: "REUNION_CLIENTE", iniciaEn: row.inicioPropuesto, terminaEn: row.finPropuesto, proyecto: row.proyecto })),
    ].sort((a, b) => new Date(a.iniciaEn).getTime() - new Date(b.iniciaEn).getTime());
    return finish(merged.slice(skip, skip + pageSize), eventTotal + meetingTotal);
  }
}
