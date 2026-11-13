import { Body,Controller,Post } from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsEmail,IsNotEmpty,IsString,MaxLength,MinLength } from "class-validator";
import { createHash,randomBytes } from "node:crypto";
import * as argon2 from "argon2";
import { ApiTags } from "@nestjs/swagger";
import { AuditService } from "../audit.service";
import { PrismaService } from "../prisma.service";
import { PasswordResetDeliveryService } from "./password-reset-delivery.service";
const trim=({value}:{value:unknown})=>typeof value==="string"?value.trim():value;const hash=(token:string)=>createHash("sha256").update(token).digest("hex");const generic={accepted:true,message:"Si la cuenta existe y el proveedor está disponible, recibirás instrucciones."};
class ForgotDto{@Transform(trim)@IsEmail()@MaxLength(160)correo!:string;}
class ResetDto{@IsString()@IsNotEmpty()@MinLength(30)token!:string;@IsString()@MinLength(12)@MaxLength(128)password!:string;}
@ApiTags("auth")@Controller("auth/password")
export class PasswordRecoveryController{constructor(private readonly prisma:PrismaService,private readonly delivery:PasswordResetDeliveryService,private readonly audit:AuditService){}
  @Post("forgot")async forgot(@Body()body:ForgotDto){const user=await this.prisma.usuario.findUnique({where:{correo:body.correo.toLowerCase()}});if(!user?.activo)return generic;const recent=await this.prisma.recuperacionPassword.count({where:{usuarioId:user.id,createdAt:{gte:new Date(Date.now()-15*60_000)}}});if(recent>=3)return generic;const token=randomBytes(32).toString("base64url");const item=await this.prisma.recuperacionPassword.create({data:{usuarioId:user.id,tokenHash:hash(token),expiresAt:new Date(Date.now()+60*60_000)}});try{const result=await this.delivery.deliver(user.correo,token);if(!result.delivered){await this.prisma.recuperacionPassword.delete({where:{id:item.id}});return generic;}return{...generic,...(result.testToken?{testToken:result.testToken}:{})};}catch(error){await this.prisma.recuperacionPassword.delete({where:{id:item.id}});throw error;}}
  @Post("reset")async reset(@Body()body:ResetDto){const item=await this.prisma.recuperacionPassword.findUnique({where:{tokenHash:hash(body.token)}});if(!item||item.usedAt||item.expiresAt<=new Date())return{reset:false,message:"El enlace no es válido o ha expirado."};const passwordHash=await argon2.hash(body.password);await this.prisma.$transaction(async tx=>{const consumed=await tx.recuperacionPassword.updateMany({where:{id:item.id,usedAt:null,expiresAt:{gt:new Date()}},data:{usedAt:new Date()}});if(consumed.count!==1)throw new Error("RESET_TOKEN_CONSUMED");await tx.usuario.update({where:{id:item.usuarioId},data:{passwordHash}});await tx.sesion.updateMany({where:{usuarioId:item.usuarioId,revokedAt:null},data:{revokedAt:new Date()}});await this.audit.record(item.usuarioId,"RESET_PASSWORD","Usuario",item.usuarioId,{recoveryId:item.id},tx);});return{reset:true};}
}
