import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from "class-validator";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { AuditService } from "../audit.service";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { ClientAuthGuard, type ClientSession } from "../clients/client-auth.guard";
import { PrismaService } from "../prisma.service";
import { meetingInterval, meetingNextState, type MeetingDecision, type MeetingState } from "./meeting-workflow";

const trim = ({ value }: { value: unknown }) => typeof value === "string" ? value.trim() : value;
class ProposeMeetingDto {
  @IsUUID() proyectoId!: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(160) titulo!: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(5000) descripcion?: string;
  @IsString() inicio!: string;
  @IsString() fin!: string;
}
class RespondMeetingDto {
  @IsIn(["ACCEPT", "REJECT", "COUNTER"]) accion!: MeetingDecision;
  @IsOptional() @IsString() inicioAlternativo?: string;
  @IsOptional() @IsString() finAlternativo?: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(500) motivo?: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(2048) enlaceVirtual?: string;
}
const view = {
  proyecto: { select: { id: true, nombre: true, responsableId: true, cliente: { select: { id: true, nombre: true } } } },
  propuestaPor: { select: { id: true, contacto: { select: { nombre: true } } } },
  respondidaPor: { select: { id: true, nombre: true } },
  aceptadaPor: { select: { id: true, contacto: { select: { nombre: true } } } },
} as const;

@ApiTags("meetings") @ApiBearerAuth() @UseGuards(AuthGuard) @Controller("meetings")
export class MeetingsController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}
  private admin(user: AuthUser) { return user.roles.includes("ADMIN"); }
  private async accessible(id: string, user: AuthUser) {
    const row = await this.prisma.reunion.findFirst({
      where: { id, ...(this.admin(user) ? {} : { proyecto: { miembros: { some: { usuarioId: user.id, activo: true } } } }) },
      include: view,
    });
    if (!row) throw new NotFoundException("Reunión no encontrada en tu alcance");
    return row;
  }
  @Get()
  async list(@Req() req: Request & { user: AuthUser }) {
    return { data: await this.prisma.reunion.findMany({
      where: this.admin(req.user) ? {} : { proyecto: { miembros: { some: { usuarioId: req.user.id, activo: true } } } },
      include: view, orderBy: { createdAt: "desc" }, take: 200,
    }) };
  }
  @Get(":id")
  detail(@Param("id", new ParseUUIDPipe()) id: string, @Req() req: Request & { user: AuthUser }) { return this.accessible(id, req.user); }
  @Patch(":id/respond")
  async respond(@Param("id", new ParseUUIDPipe()) id: string, @Body() body: RespondMeetingDto, @Req() req: Request & { user: AuthUser }) {
    const row = await this.accessible(id, req.user);
    if (!this.admin(req.user) && row.proyecto.responsableId !== req.user.id)
      throw new ForbiddenException("Solo ADMIN o el responsable principal puede responder");
    let interval: ReturnType<typeof meetingInterval> | undefined;
    if (body.accion === "COUNTER") {
      if (!body.inicioAlternativo || !body.finAlternativo) throw new BadRequestException("Una alternativa requiere inicio y fin");
      try { interval = meetingInterval(body.inicioAlternativo, body.finAlternativo); }
      catch (error) { throw new BadRequestException((error as Error).message); }
    } else if (body.inicioAlternativo || body.finAlternativo) throw new BadRequestException("Fechas alternativas no permitidas para esta respuesta");
    if (body.enlaceVirtual && !/^https:\/\/\S+$/i.test(body.enlaceVirtual)) throw new BadRequestException("El enlace virtual debe utilizar HTTPS");
    let state: MeetingState;
    try { state = meetingNextState(row.estado as MeetingState, body.accion); }
    catch (error) { throw new BadRequestException((error as Error).message); }
    return this.prisma.$transaction(async tx => {
      const changed = await tx.reunion.updateMany({ where: { id, estado: "PROPOSED" }, data: {
        estado: state, respondidaPorId: req.user.id, respondidaEn: new Date(),
        confirmadaEn: state === "CONFIRMED" ? new Date() : null,
        inicioAlternativo: interval?.start ?? null, finAlternativo: interval?.end ?? null,
        enlaceVirtual: body.enlaceVirtual ?? null, motivoRechazo: state === "REJECTED" ? body.motivo ?? null : null,
      } });
      if (!changed.count) throw new BadRequestException("Esta propuesta ya fue atendida");
      await tx.notificacionCliente.create({ data: {
        destinatarioCuentaId: row.propuestaPor.id,
        tipo: body.accion === "COUNTER" ? "MEETING_COUNTERPROPOSAL" : "MEETING_STATUS_CHANGED",
        titulo: body.accion === "COUNTER" ? "Nueva contrapropuesta de reunión" : "Estado de reunión actualizado",
        mensaje: row.titulo,
        proyectoId: row.proyectoId,
        reunionId: row.id,
      } });
      await this.audit.record(req.user.id, "RESPOND_MEETING", "Reunion", id, { estado: state, accion: body.accion }, tx);
      return tx.reunion.findUniqueOrThrow({ where: { id }, include: view });
    });
  }
}

@ApiTags("client-meetings") @ApiBearerAuth() @UseGuards(ClientAuthGuard) @Controller("client/meetings")
export class ClientMeetingsController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}
  private async accessible(id: string, session: ClientSession) {
    const row = await this.prisma.reunion.findFirst({ where: { id, proyecto: { clienteId: session.clienteId } }, include: view });
    if (!row) throw new NotFoundException("Reunión no encontrada");
    return row;
  }
  @Get()
  async list(@Req() req: Request & { clientSession: ClientSession }) {
    return { data: await this.prisma.reunion.findMany({
      where: { proyecto: { clienteId: req.clientSession.clienteId } }, include: view,
      orderBy: { createdAt: "desc" }, take: 200,
    }) };
  }
  @Get(":id")
  detail(@Param("id", new ParseUUIDPipe()) id: string, @Req() req: Request & { clientSession: ClientSession }) { return this.accessible(id, req.clientSession); }
  @Post()
  async propose(@Body() body: ProposeMeetingDto, @Req() req: Request & { clientSession: ClientSession }) {
    let interval: ReturnType<typeof meetingInterval>;
    try { interval = meetingInterval(body.inicio, body.fin); }
    catch (error) { throw new BadRequestException((error as Error).message); }
    const project = await this.prisma.proyecto.findFirst({ where: { id: body.proyectoId, clienteId: req.clientSession.clienteId, archivedAt: null } });
    if (!project) throw new NotFoundException("Proyecto autorizado no encontrado");
    return this.prisma.$transaction(async tx => {
      const row = await tx.reunion.create({ data: {
        proyectoId: project.id, propuestaPorId: req.clientSession.accountId, titulo: body.titulo,
        descripcion: body.descripcion || null, inicioPropuesto: interval.start, finPropuesto: interval.end,
      } });
      if (project.responsableId) await tx.notificacion.create({ data: {
        destinatarioId: project.responsableId, tipo: "CLIENT_MEETING_PROPOSED", titulo: "Nueva propuesta de reunión",
        mensaje: row.titulo, proyectoId: project.id,
      } });
      await this.audit.record(undefined, "PROPOSE_CLIENT_MEETING", "Reunion", row.id, { cuentaId: req.clientSession.accountId, proyectoId: project.id }, tx);
      return row;
    });
  }
  @Post(":id/accept-alternative")
  async acceptAlternative(@Param("id", new ParseUUIDPipe()) id: string, @Req() req: Request & { clientSession: ClientSession }) {
    const row = await this.accessible(id, req.clientSession);
    try { meetingNextState(row.estado as MeetingState, "ACCEPT_ALTERNATIVE"); }
    catch (error) { throw new BadRequestException((error as Error).message); }
    return this.prisma.$transaction(async tx => {
      const changed = await tx.reunion.updateMany({ where: { id, estado: "COUNTERPROPOSED", inicioAlternativo: { not: null }, finAlternativo: { not: null } }, data: {
        estado: "CONFIRMED", aceptadaPorId: req.clientSession.accountId, confirmadaEn: new Date(),
      } });
      if (!changed.count) throw new BadRequestException("La alternativa ya no está pendiente");
      if (row.respondidaPorId) await tx.notificacion.create({ data: {
        destinatarioId: row.respondidaPorId, tipo: "CLIENT_MEETING_CONFIRMED", titulo: "Alternativa aceptada por el cliente",
        mensaje: row.titulo, proyectoId: row.proyectoId,
      } });
      await this.audit.record(undefined, "ACCEPT_MEETING_ALTERNATIVE", "Reunion", id, { cuentaId: req.clientSession.accountId }, tx);
      return tx.reunion.findUniqueOrThrow({ where: { id }, include: view });
    });
  }
}
