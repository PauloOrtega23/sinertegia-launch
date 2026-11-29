import {
  BadRequestException,
  Body,
  Controller,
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
  ArrayUnique,
  IsArray,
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
import {
  Prioridad,
  type Prisma,
  type TareaEstado,
} from "../generated/prisma/client";
import { AuditService } from "../audit.service";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { PrismaService } from "../prisma.service";

export const approvedTaskStates = [
  "PENDING",
  "ASSIGNED",
  "IN_PROGRESS",
  "PAUSED",
  "IN_REVIEW",
  "COMPLETED",
  "CANCELLED",
] as const;
const trim = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;
const nullable = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() || null : value;

export class TaskDto {
  @IsUUID() proyectoId!: string;
  @IsOptional() @IsUUID() parentId?: string | null;
  @IsOptional() @IsUUID() responsableId?: string | null;
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID("4", { each: true })
  colaboradorIds?: string[];
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(160) titulo!: string;
  @Transform(nullable) @IsOptional() @IsString() @MaxLength(5000) descripcion?:
    string | null;
  @IsOptional() @IsIn(Object.values(Prioridad)) prioridad?: Prioridad;
  @IsOptional() @IsIn(approvedTaskStates) estado?: TareaEstado;
  @IsOptional() @IsString() fechaInicio?: string | null;
  @IsOptional() @IsString() fechaFinEstimada?: string | null;
  @IsOptional() @IsString() fechaLimite?: string | null;
}
export class TaskUpdateDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  titulo?: string;
  @Transform(nullable) @IsOptional() @IsString() @MaxLength(5000) descripcion?:
    string | null;
  @IsOptional() @IsIn(approvedTaskStates) estado?: TareaEstado;
  @IsOptional() @IsIn(Object.values(Prioridad)) prioridad?: Prioridad;
  @IsOptional() @IsUUID() responsableId?: string | null;
  @IsOptional() @IsString() fechaInicio?: string | null;
  @IsOptional() @IsString() fechaFinEstimada?: string | null;
  @IsOptional() @IsString() fechaLimite?: string | null;
  @IsOptional() @IsInt() @Min(0) ordenKanban?: number;
}

export class TasksQueryDto {
  @IsOptional() @IsUUID() projectId?: string;
  @IsOptional() @IsIn(approvedTaskStates) state?: TareaEstado;
  @IsOptional() @IsIn(Object.values(Prioridad)) priority?: Prioridad;
  @IsOptional() @IsUUID() responsibleId?: string;
  @IsOptional() @IsIn(["true", "false"]) mine?: "true" | "false";
  @Transform(trim) @IsOptional() @IsString() @MaxLength(160) q?: string;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) page?: number;
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export class CommentDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  contenido!: string;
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

@ApiTags("tasks")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller("tasks")
export class TasksController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private isAdmin(user: AuthUser) {
    return user.roles.includes("ADMIN");
  }

  private async projectContext(proyectoId: string, user: AuthUser) {
    const project = await this.prisma.proyecto.findUnique({
      where: { id: proyectoId },
      select: {
        id: true,
        responsableId: true,
        fechaFinEstimada: true,
        miembros: {
          where: { usuarioId: user.id, activo: true },
          select: { usuarioId: true },
        },
      },
    });
    if (!project || (!this.isAdmin(user) && !project.miembros.length))
      throw new ForbiddenException("No perteneces al proyecto");
    return project;
  }

  private async taskContext(id: string, user: AuthUser) {
    const task = await this.prisma.tarea.findUnique({
      where: { id },
      include: {
        proyecto: {
          select: {
            responsableId: true,
            fechaFinEstimada: true,
            miembros: {
              where: { usuarioId: user.id, activo: true },
              select: { usuarioId: true },
            },
          },
        },
        colaboradores: {
          where: { usuarioId: user.id },
          select: { usuarioId: true },
        },
      },
    });
    if (!task) throw new NotFoundException("Tarea no encontrada");
    if (!this.isAdmin(user) && !task.proyecto.miembros.length)
      throw new ForbiddenException("No perteneces al proyecto");
    return task;
  }

  private async validParticipants(
    proyectoId: string,
    responsableId?: string | null,
    colaboradorIds: string[] = [],
  ) {
    const ids = [
      ...new Set([
        ...(responsableId ? [responsableId] : []),
        ...colaboradorIds,
      ]),
    ];
    if (!ids.length) return;
    if (responsableId && colaboradorIds.includes(responsableId))
      throw new BadRequestException(
        "El responsable no debe repetirse como colaborador",
      );
    const count = await this.prisma.proyectoMiembro.count({
      where: { proyectoId, usuarioId: { in: ids }, activo: true },
    });
    if (count !== ids.length)
      throw new BadRequestException(
        "Responsable y colaboradores deben ser miembros activos del proyecto",
      );
  }

  private validateDates(
    start: Date | null | undefined,
    end: Date | null | undefined,
    limit: Date | null | undefined,
  ) {
    if (start && end && end < start)
      throw new BadRequestException(
        "La fecha final no puede ser anterior a la fecha de inicio",
      );
    if (end && limit && end > limit)
      throw new BadRequestException(
        "La tarea no puede terminar después de la fecha final del proyecto",
      );
  }

  @Get("mine")
  async mine(@Req() req: Request & { user: AuthUser }) {
    return {
      data: await this.prisma.tarea.findMany({
        where: {
          OR: [
            { responsableId: req.user.id },
            { colaboradores: { some: { usuarioId: req.user.id } } },
          ],
        },
        include: { proyecto: { select: { id: true, nombre: true } } },
        orderBy: [{ fechaLimite: "asc" }, { createdAt: "desc" }],
        take: 100,
      }),
    };
  }

  @Get()
  async list(
    @Query() query: TasksQueryDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    if (query.projectId) await this.projectContext(query.projectId, req.user);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where = {
      ...(query.projectId
        ? { proyectoId: query.projectId }
        : this.isAdmin(req.user)
          ? {}
          : {
              proyecto: {
                miembros: { some: { usuarioId: req.user.id, activo: true } },
              },
            }),
      ...(query.state ? { estado: query.state } : {}),
      ...(query.priority ? { prioridad: query.priority } : {}),
      ...(query.responsibleId ? { responsableId: query.responsibleId } : {}),
      ...(query.mine === "true" ? { OR: [ { responsableId: req.user.id }, { colaboradores: { some: { usuarioId: req.user.id } } } ] } : {}),
      ...(query.q
        ? { titulo: { contains: query.q, mode: "insensitive" as const } }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.tarea.findMany({
        where,
        include: {
          proyecto: { select: { id: true, nombre: true } },
          responsableMiembro: {
            include: { usuario: { select: { id: true, nombre: true } } },
          },
          colaboradores: {
            include: { usuario: { select: { id: true, nombre: true } } },
          },
          dependeDe: {
            include: {
              dependeDe: { select: { id: true, titulo: true, estado: true } },
            },
          },
          _count: {
            select: { comentarios: true, subtareas: true, checklist: true },
          },
        },
        orderBy: [{ ordenKanban: "asc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.tarea.count({ where }),
    ]);
    return {
      data,
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    };
  }

  @Post()
  async create(
    @Body() body: TaskDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    const project = await this.projectContext(body.proyectoId, req.user);
    if (!this.isAdmin(req.user) && project.responsableId !== req.user.id)
      throw new ForbiddenException(
        "Solo ADMIN o el responsable principal puede crear tareas",
      );
    await this.validParticipants(
      body.proyectoId,
      body.responsableId,
      body.colaboradorIds,
    );
    if (body.parentId) {
      const parent = await this.prisma.tarea.findFirst({
        where: { id: body.parentId, proyectoId: body.proyectoId },
      });
      if (!parent)
        throw new BadRequestException(
          "La tarea principal debe pertenecer al mismo proyecto",
        );
    }
    const fechaInicio = parseDate(body.fechaInicio, "fechaInicio");
    const fechaFinEstimada = parseDate(
      body.fechaFinEstimada,
      "fechaFinEstimada",
    );
    const fechaLimite = parseDate(body.fechaLimite, "fechaLimite");
    this.validateDates(fechaInicio, fechaFinEstimada, project.fechaFinEstimada);
    const estado = body.estado ?? (body.responsableId ? "ASSIGNED" : "PENDING");
    if (estado === "ASSIGNED" && !body.responsableId)
      throw new BadRequestException("Una tarea asignada requiere responsable");
    const { colaboradorIds = [], ...taskInput } = body;

    return this.prisma.$transaction(async (tx) => {
      const completedAt = estado === "COMPLETED" ? new Date() : undefined;
      const task = await tx.tarea.create({
        data: {
          ...taskInput,
          estado,
          ...(completedAt ? { completedAt, avancePorcentaje: 100 } : {}),
          fechaInicio,
          fechaFinEstimada,
          fechaLimite,
          creadoPorId: req.user.id,
        },
      });
      if (colaboradorIds.length)
        await tx.tareaColaborador.createMany({
          data: colaboradorIds.map((usuarioId) => ({
            tareaId: task.id,
            proyectoId: task.proyectoId,
            usuarioId,
          })),
        });
      if (completedAt && !task.parentId) {
        const participants = [
          ...(task.responsableId ? [{ usuarioId: task.responsableId, rol: "RESPONSABLE" as const }] : []),
          ...colaboradorIds.map(usuarioId => ({ usuarioId, rol: "COLABORADOR" as const })),
        ];
        if (participants.length) await tx.contribucionProductividad.createMany({
          data: participants.map(participant => ({ tareaId: task.id, proyectoId: task.proyectoId, completedAt, ...participant })),
          skipDuplicates: true,
        });
      }
      await tx.tareaHistorial.create({
        data: {
          tareaId: task.id,
          actorId: req.user.id,
          accion: "CREATE",
          datosNuevos: {
            titulo: task.titulo,
            estado: task.estado,
            responsableId: task.responsableId,
            colaboradorIds,
          },
        },
      });
      await this.audit.record(
        req.user.id,
        "CREATE",
        "Tarea",
        task.id,
        { titulo: task.titulo },
        tx,
      );
      return task;
    });
  }

  @Get(":id")
  async detail(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Req() req: Request & { user: AuthUser },
  ) {
    await this.taskContext(id, req.user);
    return this.prisma.tarea.findUnique({
      where: { id },
      include: {
        proyecto: { select: { id: true, nombre: true, responsableId: true } },
        responsableMiembro: {
          include: {
            usuario: { select: { id: true, nombre: true, correo: true } },
          },
        },
        colaboradores: {
          include: {
            usuario: { select: { id: true, nombre: true, correo: true } },
          },
        },
        subtareas: { orderBy: [{ ordenKanban: "asc" }, { createdAt: "asc" }] },
        checklist: {
          include: { propietario: { select: { id: true, nombre: true } } },
          orderBy: { createdAt: "asc" },
        },
        dependeDe: {
          include: {
            dependeDe: { select: { id: true, titulo: true, estado: true } },
          },
        },
        comentarios: {
          where: { deletedAt: null },
          include: { autor: { select: { id: true, nombre: true } } },
          orderBy: { createdAt: "asc" },
        },
        historial: {
          include: { actor: { select: { id: true, nombre: true } } },
          orderBy: { createdAt: "desc" },
          take: 50,
        },
      },
    });
  }

  @Patch(":id")
  async update(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: TaskUpdateDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    const task = await this.taskContext(id, req.user);
    const entries = Object.entries(body).filter(
      ([, value]) => value !== undefined,
    );
    if (!entries.length)
      throw new BadRequestException("Indica al menos un campo para actualizar");
    const admin = this.isAdmin(req.user);
    const taskResponsible = task.responsableId === req.user.id;
    const projectResponsible = task.proyecto.responsableId === req.user.id;
    const contentFields = ["titulo", "descripcion", "prioridad"];
    const planningFields = [
      "fechaInicio",
      "fechaFinEstimada",
      "fechaLimite",
      "ordenKanban",
    ];
    if (
      entries.some(([key]) => contentFields.includes(key)) &&
      !admin &&
      !taskResponsible
    )
      throw new ForbiddenException(
        "Solo ADMIN o el responsable de la tarea puede editar su contenido",
      );
    if (body.responsableId !== undefined && !admin)
      throw new ForbiddenException("Solo ADMIN puede reasignar la tarea");
    if (
      entries.some(([key]) => planningFields.includes(key)) &&
      !admin &&
      !projectResponsible
    )
      throw new ForbiddenException(
        "Solo ADMIN o el responsable principal puede modificar fechas y orden",
      );
    if (
      body.estado !== undefined &&
      !admin &&
      !taskResponsible &&
      !projectResponsible
    )
      throw new ForbiddenException("No puedes cambiar el estado de esta tarea");
    if (body.responsableId !== undefined) {
      await this.validParticipants(task.proyectoId, body.responsableId);
      if (body.responsableId) {
        const alreadyCollaborates = await this.prisma.tareaColaborador.count({
          where: { tareaId: id, usuarioId: body.responsableId },
        });
        if (alreadyCollaborates)
          throw new BadRequestException(
            "El responsable no debe repetirse como colaborador",
          );
      }
    }
    const finalResponsibleId =
      body.responsableId === undefined
        ? task.responsableId
        : body.responsableId;
    if (body.estado === "ASSIGNED" && !finalResponsibleId)
      throw new BadRequestException("Una tarea asignada requiere responsable");
    if (body.estado === "COMPLETED") {
      const incomplete = await this.prisma.tarea.count({
        where: { parentId: id, estado: { not: "COMPLETED" } },
      });
      if (incomplete)
        throw new BadRequestException(
          "No se puede completar una tarea con subtareas incompletas",
        );
    }
    const data = Object.fromEntries(entries) as Record<string, unknown>;
    const fechaInicio = parseDate(body.fechaInicio, "fechaInicio");
    const fechaFinEstimada = parseDate(
      body.fechaFinEstimada,
      "fechaFinEstimada",
    );
    const fechaLimite = parseDate(body.fechaLimite, "fechaLimite");
    const finalStart =
      fechaInicio === undefined ? task.fechaInicio : fechaInicio;
    const finalEnd =
      fechaFinEstimada === undefined ? task.fechaFinEstimada : fechaFinEstimada;
    this.validateDates(finalStart, finalEnd, task.proyecto.fechaFinEstimada);
    if (body.fechaInicio !== undefined) data.fechaInicio = fechaInicio;
    if (body.fechaFinEstimada !== undefined)
      data.fechaFinEstimada = fechaFinEstimada;
    if (body.fechaLimite !== undefined) data.fechaLimite = fechaLimite;
    if (
      body.estado === undefined &&
      body.responsableId &&
      task.estado === "PENDING"
    )
      data.estado = "ASSIGNED";
    if (
      body.estado === undefined &&
      body.responsableId === null &&
      task.estado === "ASSIGNED"
    )
      data.estado = "PENDING";
    if (body.estado === "COMPLETED")
      Object.assign(data, { avancePorcentaje: 100, completedAt: new Date() });
    else if (body.estado && task.estado === "COMPLETED")
      Object.assign(data, { completedAt: null });

    return this.prisma.$transaction(async (tx) => {
      const item = await tx.tarea.update({
        where: { id },
        data: data as Prisma.TareaUpdateInput,
      });
      if (body.estado === "COMPLETED" && task.estado !== "COMPLETED" && !task.parentId) {
        const collaborators = await tx.tareaColaborador.findMany({ where: { tareaId: id }, select: { usuarioId: true } });
        const participants = [
          ...(item.responsableId ? [{ usuarioId: item.responsableId, rol: "RESPONSABLE" as const }] : []),
          ...collaborators.map(collaborator => ({ usuarioId: collaborator.usuarioId, rol: "COLABORADOR" as const })),
        ];
        if (participants.length) await tx.contribucionProductividad.createMany({
          data: participants.map(participant => ({ tareaId: id, proyectoId: item.proyectoId, completedAt: item.completedAt!, ...participant })),
          skipDuplicates: true,
        });
      }
      await tx.tareaHistorial.create({
        data: {
          tareaId: id,
          actorId: req.user.id,
          accion: "UPDATE",
          datosAnteriores: {
            estado: task.estado,
            responsableId: task.responsableId,
          },
          datosNuevos: data as Prisma.InputJsonValue,
        },
      });
      await this.audit.record(req.user.id, "UPDATE", "Tarea", id, data, tx);
      return item;
    });
  }

  @Post(":id/comments")
  async comment(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: CommentDto,
    @Req() req: Request & { user: AuthUser },
  ) {
    const task = await this.taskContext(id, req.user);
    const canComment =
      this.isAdmin(req.user) ||
      task.responsableId === req.user.id ||
      task.proyecto.responsableId === req.user.id ||
      task.colaboradores.length > 0;
    if (!canComment)
      throw new ForbiddenException(
        "Solo participantes de la tarea pueden comentar",
      );
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.comentario.create({
        data: { tareaId: id, autorId: req.user.id, contenido: body.contenido },
      });
      await this.audit.record(
        req.user.id,
        "COMMENT",
        "Tarea",
        id,
        undefined,
        tx,
      );
      return item;
    });
  }
}
