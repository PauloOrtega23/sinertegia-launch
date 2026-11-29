import { BadRequestException, Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post, Req, Res, StreamableFile, UseGuards } from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { AuditService } from "../audit.service";
import { ClientAuthGuard, type ClientSession } from "../clients/client-auth.guard";
import { ClientFileStorageService } from "../clients/client-file-storage.service";
import { PrismaService } from "../prisma.service";

const trim = ({ value }: { value: unknown }) => typeof value === "string" ? value.trim() : value;
class ClientVersionReviewDto {
  @IsIn(["APPROVE", "CHANGES_REQUESTED"]) decision!: "APPROVE" | "CHANGES_REQUESTED";
  @Transform(trim) @IsOptional() @IsString() @MaxLength(5000) comentario?: string;
}

/** Proyección limitada a la empresa: jamás entregar tarea interna ni contactos de otras empresas. */
@ApiTags("client-deliverables") @ApiBearerAuth() @UseGuards(ClientAuthGuard) @Controller("client/deliverables")
export class ClientDeliverablesController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly storage: ClientFileStorageService) {}
  private async accessible(id: string, session: ClientSession) {
    const row = await this.prisma.entregable.findFirst({
      where: { id, proyecto: { clienteId: session.clienteId }, versiones: { some: { visibleCliente: true } } },
      select: { id: true, nombre: true, descripcion: true, proyecto: { select: { id: true, nombre: true } },
        versiones: { where: { visibleCliente: true }, select: {
          id: true, numeroVersion: true, submittedAt: true, estadoRevision: true,
          archivo: { select: { id: true, nombreOriginal: true, mimeType: true, tamanoBytes: true } },
          respuestas: { select: { id: true, decision: true, comentario: true, createdAt: true }, orderBy: { createdAt: "desc" } },
        }, orderBy: { numeroVersion: "desc" } },
      },
    });
    if (!row) throw new NotFoundException("Entregable no disponible para tu empresa");
    return row;
  }
  private serialize(row: Awaited<ReturnType<ClientDeliverablesController["accessible"]>>) {
    return { ...row, versiones: row.versiones.map(v=>({...v, archivo:{...v.archivo,tamanoBytes:v.archivo.tamanoBytes.toString()}})) };
  }
  @Get()
  async list(@Req() req: Request & { clientSession: ClientSession }) {
    const rows = await this.prisma.entregable.findMany({
      where: { proyecto: { clienteId: req.clientSession.clienteId }, versiones: { some: { visibleCliente: true } } },
      select: { id: true, nombre: true, descripcion: true, proyecto: { select: { id: true, nombre: true } },
        _count: { select: { versiones: { where: { visibleCliente: true } } } } },
      orderBy: { createdAt: "desc" }, take: 200,
    });
    return { data: rows };
  }
  @Get(":id")
  async detail(@Param("id",new ParseUUIDPipe())id:string,@Req()req:Request&{clientSession:ClientSession}) {
    return this.serialize(await this.accessible(id,req.clientSession));
  }
  @Get(":id/versions/:versionId/download")
  async download(@Param("id",new ParseUUIDPipe())id:string,@Param("versionId",new ParseUUIDPipe())versionId:string,@Req()req:Request&{clientSession:ClientSession},@Res({passthrough:true})res:Response) {
    const item=await this.accessible(id,req.clientSession);
    if(!item.versiones.some(v=>v.id===versionId))throw new NotFoundException("Versión no publicada");
    const version=await this.prisma.entregableVersion.findUnique({where:{id:versionId},include:{archivo:true}});
    if(!version||!version.visibleCliente)throw new NotFoundException("Versión no disponible");
    const bytes=await this.storage.read(version.archivo.storageKey);
    res.setHeader("Content-Type",version.archivo.mimeType);
    res.setHeader("Content-Disposition",`attachment; filename*=UTF-8''${encodeURIComponent(version.archivo.nombreOriginal)}`);
    res.setHeader("Cache-Control","private, no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    return new StreamableFile(bytes);
  }
  @Post(":id/versions/:versionId/responses")
  async respond(@Param("id",new ParseUUIDPipe())id:string,@Param("versionId",new ParseUUIDPipe())versionId:string,@Body()body:ClientVersionReviewDto,@Req()req:Request&{clientSession:ClientSession}) {
    const item=await this.accessible(id,req.clientSession);
    if(!item.versiones.some(v=>v.id===versionId))throw new NotFoundException("Versión no publicada");
    return this.prisma.$transaction(async tx=>{
      const version=await tx.entregableVersion.findUnique({where:{id:versionId},include:{entregable:{select:{proyectoId:true}}}});
      if(!version?.visibleCliente)throw new NotFoundException("Versión no publicada");
      if(version.estadoRevision==="APPROVED")throw new BadRequestException("La aprobación oficial ya fue confirmada");
      const response=await tx.respuestaEntregable.create({data:{versionId,cuentaClienteId:req.clientSession.accountId,decision:body.decision,comentario:body.comentario||null}});
      const project=await tx.proyecto.findUnique({where:{id:version.entregable.proyectoId}});
      if(project?.responsableId)await tx.notificacion.create({data:{destinatarioId:project.responsableId,tipo:"CLIENT_DELIVERABLE_REVIEW",titulo:"Respuesta del cliente a un entregable",mensaje:body.decision==="APPROVE"?"Aprobación propuesta":"Se solicitaron correcciones",proyectoId:project.id,entregableId:id}});
      await this.audit.record(undefined,"REVIEW_CLIENT_DELIVERABLE","Entregable",id,{cuentaId:req.clientSession.accountId,versionId,decision:body.decision},tx);
      return response;
    },{isolationLevel:"Serializable"});
  }
}
