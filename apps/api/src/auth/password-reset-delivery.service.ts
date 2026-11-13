import { Injectable, ServiceUnavailableException } from "@nestjs/common";

@Injectable()
export class PasswordResetDeliveryService{
  async deliver(correo:string,token:string,scope:"internal"|"client"="internal"){const mode=(process.env.PASSWORD_RESET_DELIVERY_MODE??"disabled").toLowerCase();const resetBase=scope==="client"?process.env.PASSWORD_RESET_CLIENT_URL:process.env.PASSWORD_RESET_WEB_URL??"http://localhost:3000/reset-password";const resetUrl=`${resetBase??""}?token=${encodeURIComponent(token)}`;
    if(mode==="test"&&process.env.NODE_ENV==="test")return{delivered:true,testToken:token};
    if(mode==="webhook"){if(!resetBase)throw new ServiceUnavailableException("Falta PASSWORD_RESET_CLIENT_URL para Android");const endpoint=process.env.PASSWORD_RESET_WEBHOOK_URL;if(!endpoint)throw new ServiceUnavailableException("Proveedor de recuperación no configurado");const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",...(process.env.PASSWORD_RESET_WEBHOOK_BEARER?{Authorization:`Bearer ${process.env.PASSWORD_RESET_WEBHOOK_BEARER}`}:{})},body:JSON.stringify({to:correo,template:scope==="client"?"client-password-reset":"internal-password-reset",resetUrl})});if(!response.ok)throw new ServiceUnavailableException("El proveedor de recuperación no aceptó el mensaje");return{delivered:true};}
    return{delivered:false};
  }
}
