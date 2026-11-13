import { Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { Transform, Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, Max, Min } from "class-validator";
import type { Request } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { PrismaService } from "../prisma.service";
class NotificationQueryDto{@Transform(({value})=>value===undefined?undefined:String(value))@IsOptional()@IsIn(["true","false"]) unread?:"true"|"false";@Type(()=>Number)@IsOptional()@IsInt()@Min(1) page?:number;@Type(()=>Number)@IsOptional()@IsInt()@Min(1)@Max(100) pageSize?:number;}
@ApiTags("notifications") @ApiBearerAuth() @UseGuards(AuthGuard) @Controller("notifications")
export class NotificationsController{
  constructor(private readonly prisma:PrismaService){}
  @Get()async list(@Query()query:NotificationQueryDto,@Req()req:Request&{user:AuthUser}){const page=query.page??1,pageSize=query.pageSize??30;const where={destinatarioId:req.user.id,...(query.unread==="true"?{leidaEn:null}:query.unread==="false"?{leidaEn:{not:null}}:{})};const[data,total,unread]=await this.prisma.$transaction([this.prisma.notificacion.findMany({where,orderBy:{createdAt:"desc"},skip:(page-1)*pageSize,take:pageSize}),this.prisma.notificacion.count({where}),this.prisma.notificacion.count({where:{destinatarioId:req.user.id,leidaEn:null}})]);return{data,meta:{page,pageSize,total,totalPages:Math.max(1,Math.ceil(total/pageSize)),unread}};}
  @Patch(":id/read")async read(@Param("id",new ParseUUIDPipe())id:string,@Req()req:Request&{user:AuthUser}){const item=await this.prisma.notificacion.findFirst({where:{id,destinatarioId:req.user.id}});if(!item)throw new NotFoundException("Notificación no encontrada");return this.prisma.notificacion.update({where:{id},data:{leidaEn:item.leidaEn??new Date()}});}
  @Post("read-all")async readAll(@Req()req:Request&{user:AuthUser}){const result=await this.prisma.notificacion.updateMany({where:{destinatarioId:req.user.id,leidaEn:null},data:{leidaEn:new Date()}});return{updated:result.count};}
}
