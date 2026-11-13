import { BadRequestException,Body,Controller,ForbiddenException,Get,NotFoundException,Param,ParseUUIDPipe,Patch,Post,Query,Req,Res,StreamableFile,UseGuards } from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsNotEmpty,IsOptional,IsString,IsUUID,MaxLength } from "class-validator";
import type{Request,Response}from"express";
import{ApiBearerAuth,ApiTags}from"@nestjs/swagger";
import{AuditService}from"../audit.service";import{AuthGuard,type AuthUser}from"../auth/auth.guard";import{ClientFileStorageService}from"../clients/client-file-storage.service";import{PrismaService}from"../prisma.service";import{mayConfirmDeliverable}from"./deliverable-feedback";
const trim=({value}:{value:unknown})=>typeof value==="string"?value.trim():value;const nullable=({value}:{value:unknown})=>typeof value==="string"?value.trim()||null:value;
class DeliverablesQueryDto{@IsOptional()@IsUUID()projectId?:string;}
class CreateDeliverableDto{@IsUUID()projectId!:string;@IsOptional()@IsUUID()tareaId?:string|null;@Transform(trim)@IsString()@IsNotEmpty()@MaxLength(160)nombre!:string;@Transform(nullable)@IsOptional()@IsString()@MaxLength(5000)descripcion?:string|null;}
class VersionDto{@Transform(trim)@IsString()@IsNotEmpty()@MaxLength(255)nombre!:string;@Transform(trim)@IsString()@IsNotEmpty()@MaxLength(120)mimeType!:string;@IsString()@IsNotEmpty()contenidoBase64!:string;}
@ApiTags("deliverables")@ApiBearerAuth()@UseGuards(AuthGuard)@Controller("deliverables")
export class DeliverablesController{constructor(private readonly prisma:PrismaService,private readonly audit:AuditService,private readonly storage:ClientFileStorageService){}
  private admin(user:AuthUser){return user.roles.includes("ADMIN");}
  private async project(projectId:string,user:AuthUser){const item=await this.prisma.proyecto.findFirst({where:{id:projectId,...(this.admin(user)?{}:{miembros:{some:{usuarioId:user.id,activo:true}}})}});if(!item)throw new NotFoundException("Proyecto no encontrado dentro de tu alcance");return item;}
  private async item(id:string,user:AuthUser){const item=await this.prisma.entregable.findFirst({where:{id,...(this.admin(user)?{}:{proyecto:{miembros:{some:{usuarioId:user.id,activo:true}}}})},include:{proyecto:{select:{id:true,nombre:true,responsableId:true,cliente:{select:{nombre:true}}}},tarea:{select:{id:true,titulo:true}},creadoPor:{select:{id:true,nombre:true}},versiones:{include:{archivo:{select:{id:true,nombreOriginal:true,mimeType:true,tamanoBytes:true}},enviadoPor:{select:{id:true,nombre:true}},revisadoPor:{select:{id:true,nombre:true}},respuestas:{select:{id:true,decision:true,comentario:true,createdAt:true,cuentaCliente:{select:{id:true,contacto:{select:{nombre:true}}}}},orderBy:{createdAt:"desc"}}},orderBy:{numeroVersion:"desc"}}}});if(!item)throw new NotFoundException("Entregable no encontrado");return item;}
  @Get()async list(@Query()query:DeliverablesQueryDto,@Req()req:Request&{user:AuthUser}){if(query.projectId)await this.project(query.projectId,req.user);return{data:await this.prisma.entregable.findMany({where:{...(query.projectId?{proyectoId:query.projectId}:{}),...(this.admin(req.user)?{}:{proyecto:{miembros:{some:{usuarioId:req.user.id,activo:true}}}})},include:{proyecto:{select:{id:true,nombre:true,cliente:{select:{nombre:true}}}},tarea:{select:{id:true,titulo:true}},creadoPor:{select:{id:true,nombre:true}},_count:{select:{versiones:true}}},orderBy:{createdAt:"desc"}})};}
  @Post()async create(@Body()body:CreateDeliverableDto,@Req()req:Request&{user:AuthUser}){const project=await this.project(body.projectId,req.user);if(!this.admin(req.user)&&project.responsableId!==req.user.id)throw new ForbiddenException("Solo ADMIN o el responsable principal puede crear entregables");if(body.tareaId&&!await this.prisma.tarea.findFirst({where:{id:body.tareaId,proyectoId:body.projectId}}))throw new BadRequestException("La tarea debe pertenecer al proyecto");return this.prisma.$transaction(async tx=>{const item=await tx.entregable.create({data:{proyectoId:body.projectId,tareaId:body.tareaId??null,creadoPorId:req.user.id,nombre:body.nombre,descripcion:body.descripcion}});await this.audit.record(req.user.id,"CREATE_DELIVERABLE","Entregable",item.id,{proyectoId:item.proyectoId},tx);return item;});}
  @Get(":id")async detail(@Param("id",new ParseUUIDPipe())id:string,@Req()req:Request&{user:AuthUser}){const item=await this.item(id,req.user);return{...item,versiones:item.versiones.map(version=>({...version,archivo:{...version.archivo,tamanoBytes:version.archivo.tamanoBytes.toString()}}))};}
  @Post(":id/versions")async version(@Param("id",new ParseUUIDPipe())id:string,@Body()body:VersionDto,@Req()req:Request&{user:AuthUser}){const item=await this.item(id,req.user);if(!this.admin(req.user)&&item.proyecto.responsableId!==req.user.id)throw new ForbiddenException("Solo ADMIN o el responsable principal puede publicar versiones");if(!/^[A-Za-z0-9+/]*={0,2}$/.test(body.contenidoBase64)||body.contenidoBase64.length%4===1)throw new BadRequestException("Contenido de archivo inválido");const bytes=Buffer.from(body.contenidoBase64,"base64");const stored=await this.storage.save(bytes,body.nombre,body.mimeType);try{return await this.prisma.$transaction(async tx=>{const aggregate=await tx.entregableVersion.aggregate({where:{entregableId:id},_max:{numeroVersion:true}});const file=await tx.archivo.create({data:{uploadedById:req.user.id,bucket:"deliverable-local",storageKey:stored.key,nombreOriginal:stored.originalName,mimeType:body.mimeType,tamanoBytes:BigInt(bytes.length),estado:"READY"}});const version=await tx.entregableVersion.create({data:{entregableId:id,numeroVersion:(aggregate._max.numeroVersion??0)+1,archivoId:file.id,enviadoPorId:req.user.id}});await this.audit.record(req.user.id,"PUBLISH_DELIVERABLE_VERSION","Entregable",id,{versionId:version.id,numeroVersion:version.numeroVersion,archivoId:file.id},tx);return{...version,archivo:{id:file.id,nombreOriginal:file.nombreOriginal,mimeType:file.mimeType,tamanoBytes:file.tamanoBytes.toString()}};},{isolationLevel:"Serializable"});}catch(error){await this.storage.remove(stored.key);throw error;}}
  @Patch(":id/versions/:versionId/publish")
  async publishForClient(@Param("id",new ParseUUIDPipe())id:string,@Param("versionId",new ParseUUIDPipe())versionId:string,@Req()req:Request&{user:AuthUser}){
    const item=await this.item(id,req.user);
    if(!this.admin(req.user)&&item.proyecto.responsableId!==req.user.id)throw new ForbiddenException("Solo ADMIN o el responsable del proyecto publica al cliente");
    const version=await this.prisma.entregableVersion.findFirst({where:{id:versionId,entregableId:id}});
    if(!version)throw new NotFoundException("Versión no encontrada");
    return this.prisma.$transaction(async tx=>{
      const updated=await tx.entregableVersion.update({where:{id:versionId},data:{visibleCliente:true}});
      await this.audit.record(req.user.id,"PUBLISH_DELIVERABLE_CLIENT","Entregable",id,{versionId},tx);
      return updated;
    });
  }
  @Post(":id/versions/:versionId/confirm")
  async confirmApproval(@Param("id",new ParseUUIDPipe())id:string,@Param("versionId",new ParseUUIDPipe())versionId:string,@Req()req:Request&{user:AuthUser}){
    const item=await this.item(id,req.user);
    if(!this.admin(req.user)&&item.proyecto.responsableId!==req.user.id)throw new ForbiddenException("Solo ADMIN o el responsable principal confirma una aprobación");
    return this.prisma.$transaction(async tx=>{
      const version=await tx.entregableVersion.findFirst({where:{id:versionId,entregableId:id},include:{respuestas:{orderBy:[{createdAt:"desc"},{id:"desc"}],take:1}}});
      if(!version)throw new NotFoundException("Versión no encontrada");
      if(!mayConfirmDeliverable(version.visibleCliente,version.estadoRevision,version.respuestas[0]??null))throw new BadRequestException("Se necesita una respuesta positiva reciente de cliente en una versión publicada");
      const changed=await tx.entregableVersion.updateMany({where:{id:versionId,estadoRevision:{not:"APPROVED"}},data:{estadoRevision:"APPROVED",revisadoPorId:req.user.id,reviewedAt:new Date()}});
      if(changed.count!==1)throw new BadRequestException("La versión ya fue confirmada");
      await this.audit.record(req.user.id,"CONFIRM_DELIVERABLE_APPROVAL","Entregable",id,{versionId},tx);
      return tx.entregableVersion.findUniqueOrThrow({where:{id:versionId}});
    },{isolationLevel:"Serializable"});
  }
  @Get(":id/versions/:versionId/download")async download(@Param("id",new ParseUUIDPipe())id:string,@Param("versionId",new ParseUUIDPipe())versionId:string,@Req()req:Request&{user:AuthUser},@Res({passthrough:true})res:Response){await this.item(id,req.user);const version=await this.prisma.entregableVersion.findFirst({where:{id:versionId,entregableId:id},include:{archivo:true}});if(!version)throw new NotFoundException("Versión no encontrada");const content=await this.storage.read(version.archivo.storageKey);res.setHeader("Content-Type",version.archivo.mimeType);res.setHeader("Content-Disposition",`attachment; filename*=UTF-8''${encodeURIComponent(version.archivo.nombreOriginal)}`);return new StreamableFile(content);}
}
