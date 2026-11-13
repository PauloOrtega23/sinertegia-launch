import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Req, Res, StreamableFile, UseGuards } from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min } from "class-validator";
import type { Request } from "express";
import type { Response } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuditService } from "../audit.service";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { PrismaService } from "../prisma.service";
import { ClientFileStorageService } from "../clients/client-file-storage.service";

const trim = ({ value }: { value: unknown }) => typeof value === "string" ? value.trim() : value;
class ParticipantDto { @IsUUID() usuarioId!: string; }
class ChecklistDto { @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(500) contenido!: string; @IsOptional() @IsUUID() propietarioId?: string; }
class ChecklistUpdateDto { @Transform(trim) @IsOptional() @IsString() @IsNotEmpty() @MaxLength(500) contenido?: string; @IsOptional() @IsBoolean() completado?: boolean; }
class DependencyDto { @IsUUID() dependeDeId!: string; }
const kanbanStates = ["PENDING", "ASSIGNED", "IN_PROGRESS", "PAUSED", "IN_REVIEW", "COMPLETED", "CANCELLED"] as const;
class KanbanMoveDto { @IsIn(kanbanStates) estado!: typeof kanbanStates[number]; @IsInt() @Min(0) position!: number; }
class EvidenceDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(255) nombre!: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(120) mimeType!: string;
  @IsString() @IsNotEmpty() contenidoBase64!: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(1000) descripcion?: string;
}

@ApiTags("tasks")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller("tasks")
export class TaskCollaborationController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly storage: ClientFileStorageService) {}

  private async task(id: string) {
    const task = await this.prisma.tarea.findUnique({ where: { id }, include: { proyecto: { select: { responsableId: true } }, colaboradores: { select: { usuarioId: true } } } });
    if (!task) throw new NotFoundException("Tarea no encontrada");
    return task;
  }

  private manager(user: AuthUser, projectResponsibleId: string | null) {
    if (!user.roles.includes("ADMIN") && projectResponsibleId !== user.id) throw new ForbiddenException("Solo ADMIN o el responsable principal puede gestionar esta relación");
  }

  @Patch(":id/kanban")
  async moveKanban(@Param("id", new ParseUUIDPipe()) id: string, @Body() body: KanbanMoveDto, @Req() req: Request & { user: AuthUser }) {
    const task = await this.task(id);
    this.manager(req.user, task.proyecto.responsableId);
    if (body.estado === "ASSIGNED" && !task.responsableId) throw new BadRequestException("Una tarea asignada requiere responsable");
    if (body.estado === "COMPLETED") {
      const incomplete = await this.prisma.tarea.count({ where: { parentId: id, estado: { not: "COMPLETED" } } });
      if (incomplete) throw new BadRequestException("No se puede completar una tarea con subtareas incompletas");
    }
    const [source, target] = await Promise.all([
      this.prisma.tarea.findMany({ where: { proyectoId: task.proyectoId, estado: task.estado, id: { not: id } }, select: { id: true }, orderBy: [{ ordenKanban: "asc" }, { createdAt: "asc" }] }),
      task.estado === body.estado ? Promise.resolve([]) : this.prisma.tarea.findMany({ where: { proyectoId: task.proyectoId, estado: body.estado, id: { not: id } }, select: { id: true }, orderBy: [{ ordenKanban: "asc" }, { createdAt: "asc" }] }),
    ]);
    const destination = task.estado === body.estado ? [...source] : [...target];
    destination.splice(Math.min(body.position, destination.length), 0, { id });
    return this.prisma.$transaction(async tx => {
      if (task.estado !== body.estado) await Promise.all(source.map((item, index) => tx.tarea.update({ where: { id: item.id }, data: { ordenKanban: index } })));
      const completedAt = body.estado === "COMPLETED" ? (task.completedAt ?? new Date()) : body.estado !== task.estado && task.estado === "COMPLETED" ? null : undefined;
      await Promise.all(destination.map((item, index) => tx.tarea.update({ where: { id: item.id }, data: item.id === id ? { estado: body.estado, ordenKanban: index, ...(completedAt !== undefined ? { completedAt, avancePorcentaje: completedAt ? 100 : task.avancePorcentaje } : {}) } : { ordenKanban: index } })));
      if (body.estado === "COMPLETED" && task.estado !== "COMPLETED" && !task.parentId) {
        const collaborators = await tx.tareaColaborador.findMany({ where: { tareaId: id }, select: { usuarioId: true } });
        const participants = [...(task.responsableId ? [{ usuarioId: task.responsableId, rol: "RESPONSABLE" as const }] : []), ...collaborators.map(item => ({ usuarioId: item.usuarioId, rol: "COLABORADOR" as const }))];
        if (participants.length) await tx.contribucionProductividad.createMany({ data: participants.map(item => ({ tareaId: id, proyectoId: task.proyectoId, completedAt: completedAt!, ...item })), skipDuplicates: true });
      }
      await tx.tareaHistorial.create({ data: { tareaId: id, actorId: req.user.id, accion: "KANBAN_MOVE", datosAnteriores: { estado: task.estado, ordenKanban: task.ordenKanban }, datosNuevos: { estado: body.estado, posicion: body.position } } });
      await this.audit.record(req.user.id, "KANBAN_MOVE", "Tarea", id, { estado: body.estado, posicion: body.position }, tx);
      return { id, estado: body.estado, ordenKanban: destination.findIndex(item => item.id === id) };
    });
  }

  private async evidenceAccess(id: string, user: AuthUser) {
    const task = await this.task(id);
    if (!user.roles.includes("ADMIN")) {
      const member = await this.prisma.proyectoMiembro.findFirst({ where: { proyectoId: task.proyectoId, usuarioId: user.id, activo: true } });
      if (!member) throw new ForbiddenException("No perteneces al proyecto de esta tarea");
    }
    return task;
  }

  @Get(":id/evidence")
  async evidence(@Param("id", new ParseUUIDPipe()) id: string, @Req() req: Request & { user: AuthUser }) {
    await this.evidenceAccess(id, req.user);
    const data = await this.prisma.evidencia.findMany({ where: { tareaId: id }, include: { archivo: { select: { id: true, nombreOriginal: true, mimeType: true, tamanoBytes: true, createdAt: true } }, autor: { select: { id: true, nombre: true } } }, orderBy: { createdAt: "desc" } });
    return { data: data.map(item => ({ ...item, archivo: { ...item.archivo, tamanoBytes: item.archivo.tamanoBytes.toString() } })) };
  }

  @Post(":id/evidence")
  async uploadEvidence(@Param("id", new ParseUUIDPipe()) id: string, @Body() body: EvidenceDto, @Req() req: Request & { user: AuthUser }) {
    const task = await this.evidenceAccess(id, req.user);
    const participant = req.user.roles.includes("ADMIN") || task.proyecto.responsableId === req.user.id || task.responsableId === req.user.id || task.colaboradores.some(item => item.usuarioId === req.user.id);
    if (!participant) throw new ForbiddenException("Solo participantes de la tarea pueden adjuntar evidencia");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(body.contenidoBase64) || body.contenidoBase64.length % 4 === 1) throw new BadRequestException("Contenido de archivo inválido");
    const bytes = Buffer.from(body.contenidoBase64, "base64");
    const stored = await this.storage.save(bytes, body.nombre, body.mimeType);
    try {
      return await this.prisma.$transaction(async tx => {
        const file = await tx.archivo.create({ data: { uploadedById: req.user.id, bucket: "task-evidence-local", storageKey: stored.key, nombreOriginal: stored.originalName, mimeType: body.mimeType, tamanoBytes: BigInt(bytes.length), estado: "READY" } });
        const evidence = await tx.evidencia.create({ data: { tareaId: id, archivoId: file.id, autorId: req.user.id, descripcion: body.descripcion?.trim() || null } });
        await tx.tareaHistorial.create({ data: { tareaId: id, actorId: req.user.id, accion: "UPLOAD_EVIDENCE", datosNuevos: { evidenciaId: evidence.id, archivoId: file.id } } });
        await this.audit.record(req.user.id, "UPLOAD_TASK_EVIDENCE", "Tarea", id, { evidenciaId: evidence.id, archivoId: file.id }, tx);
        return { id: evidence.id, descripcion: evidence.descripcion, archivo: { id: file.id, nombreOriginal: file.nombreOriginal, mimeType: file.mimeType, tamanoBytes: file.tamanoBytes.toString() } };
      });
    } catch (error) { await this.storage.remove(stored.key); throw error; }
  }

  @Get(":id/evidence/:evidenceId/download")
  async downloadEvidence(@Param("id", new ParseUUIDPipe()) id: string, @Param("evidenceId", new ParseUUIDPipe()) evidenceId: string, @Req() req: Request & { user: AuthUser }, @Res({ passthrough: true }) response: Response) {
    await this.evidenceAccess(id, req.user);
    const evidence = await this.prisma.evidencia.findFirst({ where: { id: evidenceId, tareaId: id }, include: { archivo: true } });
    if (!evidence) throw new NotFoundException("Evidencia no encontrada para esta tarea");
    const content = await this.storage.read(evidence.archivo.storageKey);
    response.setHeader("Content-Type", evidence.archivo.mimeType);
    response.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(evidence.archivo.nombreOriginal)}`);
    return new StreamableFile(content);
  }

  @Post(":id/collaborators")
  async addCollaborator(@Param("id", new ParseUUIDPipe()) id: string, @Body() body: ParticipantDto, @Req() req: Request & {user:AuthUser}) {
    const task = await this.task(id);
    this.manager(req.user, task.proyecto.responsableId);
    if (task.responsableId === body.usuarioId) throw new BadRequestException("El responsable no debe repetirse como colaborador");
    const member = await this.prisma.proyectoMiembro.findFirst({ where: { proyectoId: task.proyectoId, usuarioId: body.usuarioId, activo: true } });
    if (!member) throw new BadRequestException("El colaborador debe ser miembro activo del proyecto");
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.tareaColaborador.upsert({ where: { tareaId_usuarioId: { tareaId: id, usuarioId: body.usuarioId } }, update: {}, create: { tareaId: id, proyectoId: task.proyectoId, usuarioId: body.usuarioId } });
      await tx.tareaHistorial.create({ data: { tareaId:id, actorId:req.user.id, accion:"ADD_COLLABORATOR", datosNuevos:{usuarioId:body.usuarioId} } });
      await this.audit.record(req.user.id,"ADD_COLLABORATOR","Tarea",id,body,tx);
      return item;
    });
  }

  @Delete(":id/collaborators/:userId")
  async removeCollaborator(@Param("id", new ParseUUIDPipe()) id:string, @Param("userId", new ParseUUIDPipe()) userId:string, @Req() req:Request & {user:AuthUser}) {
    const task = await this.task(id);
    this.manager(req.user,task.proyecto.responsableId);
    const existing = await this.prisma.tareaColaborador.findUnique({where:{tareaId_usuarioId:{tareaId:id,usuarioId:userId}}});
    if (!existing) throw new NotFoundException("Colaborador no encontrado en la tarea");
    return this.prisma.$transaction(async (tx)=>{
      await tx.tareaColaborador.delete({where:{tareaId_usuarioId:{tareaId:id,usuarioId:userId}}});
      await tx.tareaHistorial.create({data:{tareaId:id,actorId:req.user.id,accion:"REMOVE_COLLABORATOR",datosAnteriores:{usuarioId:userId}}});
      await this.audit.record(req.user.id,"REMOVE_COLLABORATOR","Tarea",id,{usuarioId:userId},tx);
      return {removed:true};
    });
  }

  @Post(":id/checklist")
  async createChecklist(@Param("id", new ParseUUIDPipe()) id:string,@Body() body:ChecklistDto,@Req() req:Request & {user:AuthUser}) {
    const task=await this.task(id);
    const owner=body.propietarioId ?? req.user.id;
    const privileged=req.user.roles.includes("ADMIN") || task.responsableId===req.user.id || task.proyecto.responsableId===req.user.id;
    if (owner!==req.user.id && !privileged) throw new ForbiddenException("Solo puedes crear elementos propios de checklist");
    const participant=task.responsableId===owner || task.colaboradores.some((item)=>item.usuarioId===owner);
    if (!participant) throw new BadRequestException("El propietario debe participar en la tarea");
    return this.prisma.$transaction(async (tx)=>{
      const item=await tx.checklistTarea.create({data:{tareaId:id,proyectoId:task.proyectoId,propietarioId:owner,contenido:body.contenido}});
      await tx.tareaHistorial.create({data:{tareaId:id,actorId:req.user.id,accion:"CREATE_CHECKLIST_ITEM",datosNuevos:{itemId:item.id,propietarioId:owner}}});
      await this.audit.record(req.user.id,"CREATE_CHECKLIST_ITEM","Tarea",id,{itemId:item.id},tx);
      return item;
    });
  }

  @Patch(":id/checklist/:itemId")
  async updateChecklist(@Param("id",new ParseUUIDPipe()) id:string,@Param("itemId",new ParseUUIDPipe()) itemId:string,@Body() body:ChecklistUpdateDto,@Req() req:Request & {user:AuthUser}) {
    const item=await this.prisma.checklistTarea.findFirst({where:{id:itemId,tareaId:id}});
    if (!item) throw new NotFoundException("Elemento de checklist no encontrado");
    if (!req.user.roles.includes("ADMIN") && item.propietarioId!==req.user.id) throw new ForbiddenException("Solo el propietario o ADMIN puede modificar este elemento");
    const data=Object.fromEntries(Object.entries(body).filter(([,value])=>value!==undefined));
    if (!Object.keys(data).length) throw new BadRequestException("Indica al menos un campo para actualizar");
    if (body.completado!==undefined) data.completedAt=body.completado?new Date():null;
    return this.prisma.$transaction(async (tx)=>{
      const updated=await tx.checklistTarea.update({where:{id:itemId},data});
      await tx.tareaHistorial.create({data:{tareaId:id,actorId:req.user.id,accion:"UPDATE_CHECKLIST_ITEM",datosNuevos:{itemId,...body}}});
      await this.audit.record(req.user.id,"UPDATE_CHECKLIST_ITEM","Tarea",id,{itemId,...body},tx);
      return updated;
    });
  }

  @Post(":id/dependencies")
  async addDependency(@Param("id",new ParseUUIDPipe()) id:string,@Body() body:DependencyDto,@Req() req:Request & {user:AuthUser}) {
    const task=await this.task(id);
    this.manager(req.user,task.proyecto.responsableId);
    if (id===body.dependeDeId) throw new BadRequestException("Una tarea no puede depender de sí misma");
    const predecessor=await this.prisma.tarea.findFirst({where:{id:body.dependeDeId,proyectoId:task.proyectoId}});
    if (!predecessor) throw new BadRequestException("La dependencia debe pertenecer al mismo proyecto");
    const edges=await this.prisma.tareaDependencia.findMany({where:{proyectoId:task.proyectoId},select:{tareaId:true,dependeDeId:true}});
    const graph=new Map<string,string[]>();
    for (const edge of edges) graph.set(edge.tareaId,[...(graph.get(edge.tareaId)??[]),edge.dependeDeId]);
    const pending=[body.dependeDeId]; const visited=new Set<string>();
    while(pending.length){const current=pending.pop()!;if(current===id) throw new BadRequestException("La dependencia generaría un ciclo");if(visited.has(current))continue;visited.add(current);pending.push(...(graph.get(current)??[]));}
    return this.prisma.$transaction(async(tx)=>{
      const item=await tx.tareaDependencia.create({data:{tareaId:id,dependeDeId:body.dependeDeId,proyectoId:task.proyectoId}});
      await tx.tareaHistorial.create({data:{tareaId:id,actorId:req.user.id,accion:"ADD_DEPENDENCY",datosNuevos:{dependeDeId:body.dependeDeId}}});
      await this.audit.record(req.user.id,"ADD_DEPENDENCY","Tarea",id,body,tx);
      return item;
    });
  }

  @Delete(":id/dependencies/:dependsOnId")
  async removeDependency(@Param("id",new ParseUUIDPipe()) id:string,@Param("dependsOnId",new ParseUUIDPipe()) dependsOnId:string,@Req() req:Request & {user:AuthUser}) {
    const task=await this.task(id);this.manager(req.user,task.proyecto.responsableId);
    const existing=await this.prisma.tareaDependencia.findUnique({where:{tareaId_dependeDeId:{tareaId:id,dependeDeId:dependsOnId}}});
    if(!existing) throw new NotFoundException("Dependencia no encontrada");
    return this.prisma.$transaction(async(tx)=>{
      await tx.tareaDependencia.delete({where:{tareaId_dependeDeId:{tareaId:id,dependeDeId:dependsOnId}}});
      await tx.tareaHistorial.create({data:{tareaId:id,actorId:req.user.id,accion:"REMOVE_DEPENDENCY",datosAnteriores:{dependeDeId:dependsOnId}}});
      await this.audit.record(req.user.id,"REMOVE_DEPENDENCY","Tarea",id,{dependeDeId:dependsOnId},tx);
      return {removed:true};
    });
  }
}

