import { Controller, Get, NotFoundException, Param, ParseUUIDPipe, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { ClientAuthGuard, type ClientSession } from "./client-auth.guard";
import { PrismaService } from "../prisma.service";

/** Proyección de proyectos para Android. No transmite tareas internas, equipo ni chat.
 * El porcentaje oficial se deja a null hasta aprobar P-01. */
@ApiTags("client-projects") @ApiBearerAuth() @UseGuards(ClientAuthGuard) @Controller("client/projects")
export class ClientProjectsController {
  constructor(private readonly prisma: PrismaService) {}
  private readonly safeFields = { id: true, nombre: true, descripcion: true, estado: true, fechaInicio: true, fechaFinEstimada: true, archivedAt: true } as const;

  @Get()
  async list(@Req() req: Request & { clientSession: ClientSession }) {
    const rows = await this.prisma.proyecto.findMany({
      where: { clienteId: req.clientSession.clienteId }, select: this.safeFields,
      orderBy: { createdAt: "desc" }, take: 200,
    });
    return { data: rows.map(row=>({ ...row, avancePorcentaje: null, motivoAvancePendiente: "P-01" })) };
  }
  @Get(":id")
  async detail(@Param("id",new ParseUUIDPipe())id:string,@Req()req:Request&{clientSession:ClientSession}) {
    const row = await this.prisma.proyecto.findFirst({ where: { id, clienteId: req.clientSession.clienteId }, select: this.safeFields });
    if(!row)throw new NotFoundException("Proyecto no encontrado para tu empresa");
    return {...row, avancePorcentaje:null, motivoAvancePendiente:"P-01"};
  }

 @Get(":id/deliverables")
  async deliverables(@Param("id", new ParseUUIDPipe()) id: string, @Req() req: Request & { clientSession: ClientSession }) {
    // 1. Validar que el proyecto pertenezca a la empresa del cliente (AC-11)
    const project = await this.prisma.proyecto.findFirst({
      where: { id, clienteId: req.clientSession.clienteId },
      select: { id: true },
    });
    if (!project) throw new NotFoundException("Proyecto no encontrado para tu empresa");

    // 2. Retornar entregables y sus versiones (AC-15), filtrando borradores internos
    const data = await this.prisma.entregable.findMany({
      where: { 
        proyectoId: id,
        versiones: { some: { visibleCliente: true } }
      },
      include: {
        versiones: {
          where: { visibleCliente: true },
          orderBy: { numeroVersion: "desc" },
        },
      },
    });

    return { data };
  }

}
