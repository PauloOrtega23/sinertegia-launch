import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Transform, Type } from "class-transformer";
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import type { Request } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ProyectoEstado } from "../generated/prisma/client";
import { AuditService } from "../audit.service";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { PrismaService } from "../prisma.service";

const trim = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;
const nullableText = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() || null : value;

export class ProjectDto {
  @IsUUID() clienteId!: string;
  @IsUUID() responsableId!: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(160) nombre!: string;
  @Transform(nullableText)
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descripcion?: string | null;
  @IsOptional() @IsEnum(ProyectoEstado) estado?: ProyectoEstado;
  @IsOptional() @IsString() fechaInicio?: string | null;
  @IsOptional() @IsString() fechaFinEstimada?: string | null;
}
export class ProjectUpdateDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  nombre?: string;
  @Transform(nullableText)
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descripcion?: string | null;
  @IsOptional() @IsEnum(ProyectoEstado) estado?: ProyectoEstado;
  @IsOptional() @IsString() fechaInicio?: string | null;
  @IsOptional() @IsString() fechaFinEstimada?: string | null;
}

export class ProjectsQueryDto {
  @Transform(trim) @IsOptional() @IsString() @MaxLength(160) q?: string;
  @IsOptional() @IsEnum(ProyectoEstado) state?: ProyectoEstado;
  @IsOptional() @IsUUID() clientId?: string;
  @IsOptional() @IsIn(["true", "false"]) archived?: "true" | "false";
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) page?: number;
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
  @IsOptional() @IsIn(["lead", "member", "all"]) scope?: "lead" | "member" | "all";
}

export class MemberDto {
  @IsUUID() usuarioId!: string;
}

function parseDate(value: string | null | undefined, field: string) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new BadRequestException(`${field} debe usar el formato AAAA-MM-DD`);
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    throw new BadRequestException(`${field} no es una fecha válida`);
  return date;
}

@ApiTags("projects")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller("projects")
export class ProjectsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private admin(user: AuthUser) {
    if (!user.roles.includes("ADMIN"))
      throw new ForbiddenException("Esta operación requiere rol administrador");
  }

  private canCreate(user: AuthUser) {
    if (!user.roles.includes("ADMIN") && !user.puedeCrearProyectos) {
      throw new ForbiddenException(
        "No tienes autorización para crear proyectos",
      );
    }
  }

  private async accessible(id: string, user: AuthUser) {
    const project = await this.prisma.proyecto.findFirst({
      where: {
        id,
        ...(user.roles.includes("ADMIN")
          ? {}
          : { miembros: { some: { usuarioId: user.id, activo: true } } }),
      },
    });
    if (!project) throw new NotFoundException("Proyecto no encontrado");
    return project;
  }

  private validateRange(
    start: Date | null | undefined,
    end: Date | null | undefined,
  ) {
    if (start && end && end < start)
      throw new BadRequestException(
        "La fecha final no puede ser anterior a la fecha de inicio",
      );
  }

  @Get()
  async list(
    @Query() query: ProjectsQueryDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    const admin = req.user.roles.includes("ADMIN");
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where = {
      archivedAt: query.archived === "true" ? { not: null } : null,
      ...(admin
        ? {}
        : { miembros: { some: { usuarioId: req.user.id, activo: true } } }),
      ...(query.scope === "lead" ? { responsableId: req.user.id } : {}),
      ...(query.scope === "member" ? { responsableId: { not: req.user.id }, miembros: { some: { usuarioId: req.user.id, activo: true } } } : {}),
      ...(query.q
        ? { nombre: { contains: query.q, mode: "insensitive" as const } }
        : {}),
      ...(query.state ? { estado: query.state } : {}),
      ...(query.clientId ? { clienteId: query.clientId } : {}),
    };
    const countsWhere = {
      archivedAt: query.archived === "true" ? { not: null } : null,
      ...(admin ? {} : { miembros: { some: { usuarioId: req.user.id, activo: true } } }),
      ...(query.q ? { nombre: { contains: query.q, mode: "insensitive" as const } } : {}),
      ...(query.state ? { estado: query.state } : {}),
      ...(query.clientId ? { clienteId: query.clientId } : {}),
    };
    const [projects, total, leadCount, memberCount] = await this.prisma.$transaction([
      this.prisma.proyecto.findMany({
        where,
        include: {
          cliente: { select: { id: true, nombre: true } },
          responsableMiembro: {
            include: { usuario: { select: { id: true, nombre: true } } },
          },
          _count: {
            select: { tareas: true, miembros: { where: { activo: true } } },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.proyecto.count({ where }),
      this.prisma.proyecto.count({ where: { ...countsWhere, responsableId: req.user.id } }),
      this.prisma.proyecto.count({ where: { ...countsWhere, responsableId: { not: req.user.id }, miembros: { some: { usuarioId: req.user.id, activo: true } } } }),
    ]);
    const data = projects.map((project) => ({
      id: project.id,
      nombre: project.nombre,
      descripcion: project.descripcion,
      estado: project.estado,
      fechaInicio: project.fechaInicio,
      fechaFinEstimada: project.fechaFinEstimada,
      cliente: project.cliente,
      responsable: project.responsableMiembro?.usuario ?? null,
      totalTareas: project._count.tareas,
      totalMiembros: project._count.miembros,
    }));
    return {
      data,
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
      scopeCounts: { lead: leadCount, member: memberCount },
    };
  }

  @Post()
  async create(
    @Body() body: ProjectDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    this.canCreate(req.user);
    const [client, responsible] = await Promise.all([
      this.prisma.cliente.findUnique({ where: { id: body.clienteId } }),
      this.prisma.usuario.findUnique({ where: { id: body.responsableId } }),
    ]);
    if (!client?.activo)
      throw new NotFoundException("Cliente activo no encontrado");
    if (!responsible?.activo)
      throw new NotFoundException("Responsable activo no encontrado");
    const fechaInicio = parseDate(body.fechaInicio, "fechaInicio");
    const fechaFinEstimada = parseDate(
      body.fechaFinEstimada,
      "fechaFinEstimada",
    );
    this.validateRange(fechaInicio, fechaFinEstimada);

    return this.prisma.$transaction(async (tx) => {
      const project = await tx.proyecto.create({
        data: {
          clienteId: body.clienteId,
          creadoPorId: req.user.id,
          nombre: body.nombre,
          descripcion: body.descripcion,
          estado: body.estado ?? "PLANNED",
          fechaInicio,
          fechaFinEstimada,
        },
      });
      await tx.proyectoMiembro.create({
        data: { proyectoId: project.id, usuarioId: body.responsableId },
      });
      const item = await tx.proyecto.update({
        where: { id: project.id },
        data: { responsableId: body.responsableId },
      });
      await this.audit.record(
        req.user.id,
        "CREATE",
        "Proyecto",
        item.id,
        { nombre: item.nombre, responsableId: body.responsableId },
        tx,
      );
      return item;
    });
  }

  @Get(":id")
  async detail(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Req() req: Request & { user: AuthUser },
  ) {
    await this.accessible(id, req.user);
    return this.prisma.proyecto.findUnique({
      where: { id },
      include: {
        cliente: true,
        responsableMiembro: {
          include: {
            usuario: { select: { id: true, nombre: true, correo: true } },
          },
        },
        miembros: {
          where: { activo: true },
          include: {
            usuario: { select: { id: true, nombre: true, correo: true } },
          },
          orderBy: { joinedAt: "asc" },
        },
        _count: { select: { tareas: true, entregables: true, eventos: true } },
      },
    });
  }

  @Patch(":id")
  async update(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: ProjectUpdateDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    this.admin(req.user);
    const existing = await this.accessible(id, req.user);
    const data = Object.fromEntries(
      Object.entries(body).filter(([, value]) => value !== undefined),
    );
    if (!Object.keys(data).length)
      throw new BadRequestException("Indica al menos un campo para actualizar");
    const fechaInicio = parseDate(body.fechaInicio, "fechaInicio");
    const fechaFinEstimada = parseDate(
      body.fechaFinEstimada,
      "fechaFinEstimada",
    );
    const finalStart =
      fechaInicio === undefined ? existing.fechaInicio : fechaInicio;
    const finalEnd =
      fechaFinEstimada === undefined
        ? existing.fechaFinEstimada
        : fechaFinEstimada;
    this.validateRange(finalStart, finalEnd);
    if (body.fechaInicio !== undefined) data.fechaInicio = fechaInicio;
    if (body.fechaFinEstimada !== undefined)
      data.fechaFinEstimada = fechaFinEstimada;

    return this.prisma.$transaction(async (tx) => {
      const item = await tx.proyecto.update({ where: { id }, data });
      await this.audit.record(req.user.id, "UPDATE", "Proyecto", id, data, tx);
      return item;
    });
  }

  @Post(":id/members")
  async addMember(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: MemberDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    this.admin(req.user);
    await this.accessible(id, req.user);
    const user = await this.prisma.usuario.findUnique({
      where: { id: body.usuarioId },
    });
    if (!user?.activo)
      throw new NotFoundException("Usuario activo no encontrado");
    return this.prisma.$transaction(async (tx) => {
      const member = await tx.proyectoMiembro.upsert({
        where: {
          proyectoId_usuarioId: { proyectoId: id, usuarioId: body.usuarioId },
        },
        update: { activo: true, leftAt: null },
        create: { proyectoId: id, usuarioId: body.usuarioId },
      });
      await this.audit.record(
        req.user.id,
        "ADD_MEMBER",
        "Proyecto",
        id,
        body,
        tx,
      );
      return member;
    });
  }

  @Patch(":id/responsible")
  async responsible(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: MemberDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    this.admin(req.user);
    await this.accessible(id, req.user);
    const member = await this.prisma.proyectoMiembro.findFirst({
      where: { proyectoId: id, usuarioId: body.usuarioId, activo: true },
    });
    if (!member)
      throw new ForbiddenException(
        "El responsable debe ser miembro activo del proyecto",
      );
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.proyecto.update({
        where: { id },
        data: { responsableId: body.usuarioId },
      });
      await this.audit.record(
        req.user.id,
        "ASSIGN_RESPONSIBLE",
        "Proyecto",
        id,
        body,
        tx,
      );
      return item;
    });
  }

  @Delete(":id/members/:userId")
  async removeMember(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Param("userId", new ParseUUIDPipe()) userId: string,
    @Req() req: Request & { user: AuthUser },
  ) {
    this.admin(req.user);
    const project = await this.accessible(id, req.user);
    if (project.responsableId === userId) {
      throw new BadRequestException(
        "Asigna otro responsable principal antes de retirar a este integrante",
      );
    }
    const member = await this.prisma.proyectoMiembro.findFirst({
      where: { proyectoId: id, usuarioId: userId, activo: true },
    });
    if (!member) throw new NotFoundException("Miembro activo no encontrado");
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.proyectoMiembro.update({
        where: { proyectoId_usuarioId: { proyectoId: id, usuarioId: userId } },
        data: { activo: false, leftAt: new Date() },
      });
      await this.audit.record(
        req.user.id,
        "REMOVE_MEMBER",
        "Proyecto",
        id,
        { usuarioId: userId },
        tx,
      );
      return item;
    });
  }

  @Patch(":id/archive")
  async archive(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Req() req: Request & { user: AuthUser },
  ) {
    this.admin(req.user);
    await this.accessible(id, req.user);
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.proyecto.update({
        where: { id },
        data: { archivedAt: new Date() },
      });
      await this.audit.record(
        req.user.id,
        "ARCHIVE",
        "Proyecto",
        id,
        undefined,
        tx,
      );
      return item;
    });
  }
}
