import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Transform, Type } from "class-transformer";
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import type { Request } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { ChatService } from "./chat.service";

const trim=({value}:{value:unknown})=>typeof value==="string"?value.trim():value;
class MessageDto{@Transform(trim)@IsString()@IsNotEmpty()@MaxLength(5000)contenido!:string;}
class MessagesQueryDto{@Type(()=>Number)@IsOptional()@IsInt()@Min(1)@Max(100)limit?:number;}

@ApiTags("chat")@ApiBearerAuth()@UseGuards(AuthGuard)@Controller("chat")
export class ChatController{
  constructor(private readonly chat:ChatService,private readonly jwt:JwtService){}
  @Post("socket-token")socketToken(@Req()req:Request&{user:AuthUser}){return this.jwt.signAsync({sub:req.user.id,kind:"INTERNAL_SOCKET"},{expiresIn:"60s"}).then(token=>({token,expiresIn:60}));}
  @Get("general")async generalMessages(@Query()query:MessagesQueryDto){return this.chat.messages((await this.chat.general()).id,query.limit);}
  @Post("general")async postGeneral(@Body()body:MessageDto,@Req()req:Request&{user:AuthUser}){return this.chat.post((await this.chat.general()).id,req.user.id,body.contenido);}
  @Post("general/read")async readGeneral(@Req()req:Request&{user:AuthUser}){return this.chat.read((await this.chat.general()).id,req.user.id);}
  @Get("tasks/:id")async taskMessages(@Param("id",new ParseUUIDPipe())id:string,@Query()query:MessagesQueryDto,@Req()req:Request&{user:AuthUser}){return this.chat.messages((await this.chat.taskAccess(id,req.user)).id,query.limit);}
  @Post("tasks/:id")async postTask(@Param("id",new ParseUUIDPipe())id:string,@Body()body:MessageDto,@Req()req:Request&{user:AuthUser}){return this.chat.post((await this.chat.taskAccess(id,req.user)).id,req.user.id,body.contenido);}
  @Post("tasks/:id/read")async readTask(@Param("id",new ParseUUIDPipe())id:string,@Req()req:Request&{user:AuthUser}){return this.chat.read((await this.chat.taskAccess(id,req.user)).id,req.user.id);}
  @Get("unread")unread(@Req()req:Request&{user:AuthUser}){return this.chat.unread(req.user);}
}
