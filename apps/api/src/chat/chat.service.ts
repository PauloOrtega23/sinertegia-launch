import { ForbiddenException, Injectable } from "@nestjs/common";
import { Prisma } from "../generated/prisma/client";
import type { AuthUser } from "../auth/auth.guard";
import { PrismaService } from "../prisma.service";

@Injectable()
export class ChatService {
  constructor(private readonly prisma:PrismaService){}
  general(){return this.prisma.conversacionChat.upsert({where:{clave:"GENERAL"},update:{},create:{clave:"GENERAL",tipo:"GENERAL"}});}
  async assertActive(userId:string){const active=await this.prisma.usuario.findFirst({where:{id:userId,activo:true},select:{id:true}});if(!active)throw new ForbiddenException("La cuenta interna ya no está activa");}
  async taskAccess(taskId:string,user:AuthUser){
    await this.assertActive(user.id);
    const task=await this.prisma.tarea.findFirst({where:{id:taskId,...(user.roles.includes("ADMIN")?{}:{AND:[{proyecto:{miembros:{some:{usuarioId:user.id,activo:true}}}},{OR:[{responsableId:user.id},{colaboradores:{some:{usuarioId:user.id}}}]}]})},select:{id:true}});
    if(!task)throw new ForbiddenException("Solo participantes activos de la tarea o ADMIN pueden acceder al chat");
    return this.prisma.conversacionChat.upsert({where:{clave:`TASK:${taskId}`},update:{},create:{clave:`TASK:${taskId}`,tipo:"TASK",tareaId:taskId}});
  }
  async messages(conversacionId:string,limit=50){const data=await this.prisma.mensajeChat.findMany({where:{conversacionId},include:{autor:{select:{id:true,nombre:true}}},orderBy:{createdAt:"desc"},take:limit});return{data:data.reverse()};}
  read(conversacionId:string,usuarioId:string){return this.prisma.lecturaChat.upsert({where:{conversacionId_usuarioId:{conversacionId,usuarioId}},update:{lastReadAt:new Date()},create:{conversacionId,usuarioId}});}
  post(conversacionId:string,userId:string,contenido:string){return this.prisma.mensajeChat.create({data:{conversacionId,autorId:userId,contenido},include:{autor:{select:{id:true,nombre:true}}}});}
  async postIdempotent(conversacionId:string,userId:string,clientMessageId:string,contenido:string){
    const existing=await this.prisma.mensajeChat.findFirst({where:{conversacionId,autorId:userId,clientMessageId},include:{autor:{select:{id:true,nombre:true}}}});if(existing)return{message:existing,created:false};
    try{const message=await this.prisma.mensajeChat.create({data:{conversacionId,autorId:userId,clientMessageId,contenido},include:{autor:{select:{id:true,nombre:true}}}});return{message,created:true};}
    catch(error){if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==="P2002"){const message=await this.prisma.mensajeChat.findFirstOrThrow({where:{conversacionId,autorId:userId,clientMessageId},include:{autor:{select:{id:true,nombre:true}}}});return{message,created:false};}throw error;}
  }
  async unread(user:AuthUser){await this.assertActive(user.id);const general=await this.prisma.conversacionChat.findUnique({where:{clave:"GENERAL"}});const taskConversations=await this.prisma.conversacionChat.findMany({where:{tipo:"TASK",...(user.roles.includes("ADMIN")?{}:{tarea:{AND:[{proyecto:{miembros:{some:{usuarioId:user.id,activo:true}}}},{OR:[{responsableId:user.id},{colaboradores:{some:{usuarioId:user.id}}}]}]}})},select:{id:true}});const ids=[...(general?[general.id]:[]),...taskConversations.map(item=>item.id)];const entries=await Promise.all(ids.map(async conversacionId=>{const read=await this.prisma.lecturaChat.findUnique({where:{conversacionId_usuarioId:{conversacionId,usuarioId:user.id}}});const count=await this.prisma.mensajeChat.count({where:{conversacionId,autorId:{not:user.id},...(read?{createdAt:{gt:read.lastReadAt}}:{})}});return[conversacionId,count]as const;}));return{total:entries.reduce((sum,[,count])=>sum+count,0),conversations:Object.fromEntries(entries)};}
}
