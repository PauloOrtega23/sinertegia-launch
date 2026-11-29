import { Body, Controller, Post } from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsEmail, IsString, IsUUID, MaxLength, MinLength } from "class-validator";
import { createHash, randomBytes } from "node:crypto";
import * as argon2 from "argon2";
import { ApiTags } from "@nestjs/swagger";
import { AuditService } from "../audit.service";
import { PasswordResetDeliveryService } from "../auth/password-reset-delivery.service";
import { PrismaService } from "../prisma.service";

const trim = ({value}:{value:unknown}) => typeof value==="string"?value.trim():value;
const hash=(token:string)=>createHash("sha256").update(token).digest("hex");
const generic={accepted:true,message:"Si la cuenta existe y el servicio está habilitado, recibirás instrucciones."};
class ForgotClientDto { @IsUUID() clienteId!:string; @Transform(trim) @IsEmail() @MaxLength(160) correo!:string; }
class MobileForgotDto { @Transform(trim) @IsEmail() @MaxLength(160) correo!:string; }
class ResetClientDto { @IsString() @MinLength(30) token!:string; @IsString() @MinLength(12) @MaxLength(128) password!:string; }

@ApiTags("client-auth") @Controller("client-auth/password")
export class ClientPasswordRecoveryController {
  constructor(private readonly prisma:PrismaService,private readonly delivery:PasswordResetDeliveryService,private readonly audit:AuditService){}
  /** No exige clienteId en Android; solo envía si el correo identifica exactamente una cuenta. */
  @Post("mobile-forgot")
  async mobileForgot(@Body()body:MobileForgotDto) {
    const contacts = await this.prisma.contactoCliente.findMany({
      where: { correo:body.correo.toLowerCase(), activo:true, cliente:{ activo:true }, cuenta:{ is:{ activo:true } } },
      select: { clienteId:true }, take:2,
    });
    if (contacts.length !== 1) return generic;
    return this.forgot({ clienteId: contacts[0].clienteId, correo: body.correo });
  }
  @Post("forgot")
  async forgot(@Body()body:ForgotClientDto){
    const contact=await this.prisma.contactoCliente.findFirst({where:{clienteId:body.clienteId,correo:body.correo.toLowerCase(),activo:true,cliente:{activo:true}},include:{cuenta:true}});
    if(!contact?.cuenta?.activo)return generic;
    const recent=await this.prisma.recuperacionPasswordCliente.count({where:{cuentaId:contact.cuenta.id,createdAt:{gte:new Date(Date.now()-15*60_000)}}});
    if(recent>=3)return generic;
    const token=randomBytes(32).toString("base64url");
    const item=await this.prisma.recuperacionPasswordCliente.create({data:{cuentaId:contact.cuenta.id,tokenHash:hash(token),expiresAt:new Date(Date.now()+60*60_000)}});
    try {
      const result=await this.delivery.deliver(contact.correo,token,"client");
      if(!result.delivered){await this.prisma.recuperacionPasswordCliente.delete({where:{id:item.id}});return generic;}
      return {...generic,...(result.testToken?{testToken:result.testToken}:{})};
    }catch(error){await this.prisma.recuperacionPasswordCliente.delete({where:{id:item.id}});throw error;}
  }
  @Post("reset")
  async reset(@Body()body:ResetClientDto){
    const item=await this.prisma.recuperacionPasswordCliente.findUnique({where:{tokenHash:hash(body.token)}});
    if(!item||item.usedAt||item.expiresAt<=new Date())return{reset:false,message:"El enlace no es válido o ha expirado."};
    const passwordHash=await argon2.hash(body.password);
    return this.prisma.$transaction(async tx=>{
      const consumed=await tx.recuperacionPasswordCliente.updateMany({where:{id:item.id,usedAt:null,expiresAt:{gt:new Date()}},data:{usedAt:new Date()}});
      if(!consumed.count)return{reset:false,message:"El enlace ya fue utilizado o expiró."};
      await tx.cuentaCliente.update({where:{id:item.cuentaId},data:{passwordHash,sessionVersion:{increment:1}}});
      await this.audit.record(undefined,"RESET_CLIENT_PASSWORD","CuentaCliente",item.cuentaId,{recoveryId:item.id},tx);
      return{reset:true};
    });
  }
}
