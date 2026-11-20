import { UsePipes, ValidationPipe } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConnectedSocket, MessageBody, OnGatewayInit, SubscribeMessage, WebSocketGateway, WebSocketServer } from "@nestjs/websockets";
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateIf } from "class-validator";
import type { Server, Socket } from "socket.io";
import { PrismaService } from "../prisma.service";
import type { AuthUser } from "../auth/auth.guard";
import { ChatService } from "./chat.service";

type AuthSocket=Socket&{data:{user:AuthUser}};
class RoomDto{@IsIn(["GENERAL","TASK"])scope!:"GENERAL"|"TASK";@ValidateIf(item=>item.scope==="TASK")@IsUUID()taskId?:string;}
class SocketMessageDto extends RoomDto{@IsUUID()clientMessageId!:string;@IsString()@IsNotEmpty()@MaxLength(5000)contenido!:string;}

@WebSocketGateway({namespace:"/chat",cors:{origin:process.env.WEB_ORIGIN??"http://localhost:3000",credentials:true}})
@UsePipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true}))
export class ChatGateway implements OnGatewayInit{
  @WebSocketServer()server!:Server;
  constructor(private readonly jwt:JwtService,private readonly prisma:PrismaService,private readonly chat:ChatService){}
  afterInit(server:Server){server.use(async(socket,next)=>{try{const raw=String(socket.handshake.auth?.token??"");const payload=await this.jwt.verifyAsync<{sub:string;kind?:string}>(raw);if(payload.kind!=="INTERNAL_SOCKET")throw new Error("kind");const user=await this.prisma.usuario.findUnique({where:{id:payload.sub},include:{roles:{include:{rol:true}}}});if(!user?.activo)throw new Error("user");(socket as AuthSocket).data.user={id:user.id,nombre:user.nombre,correo:user.correo,roles:user.roles.map(item=>item.rol.codigo),puedeCrearProyectos:user.puedeCrearProyectos};next();}catch{next(new Error("UNAUTHORIZED"));}});}
  private async room(body:RoomDto,user:AuthUser){if(body.scope==="GENERAL")return this.chat.general();return this.chat.taskAccess(body.taskId!,user);}
  private async emitAuthorized(conversation:{id:string;tareaId:string|null},event:string,payload:unknown){const room=`conversation:${conversation.id}`;const sockets=await this.server.in(room).fetchSockets();for(const socket of sockets){const user=(socket.data as {user?:AuthUser}).user;try{if(!user)throw new Error("user");if(conversation.tareaId)await this.chat.taskAccess(conversation.tareaId,user);else await this.chat.assertActive(user.id);socket.emit(event,payload);}catch{await socket.leave(room);socket.emit("chat:access-revoked",{conversationId:conversation.id});}}}
  @SubscribeMessage("chat:join")async join(@MessageBody()body:RoomDto,@ConnectedSocket()socket:AuthSocket){try{const conversation=await this.room(body,socket.data.user);await socket.join(`conversation:${conversation.id}`);await this.chat.read(conversation.id,socket.data.user.id);return{ok:true,conversationId:conversation.id};}catch(error){return{ok:false,status:403,message:error instanceof Error?error.message:"Acceso denegado"};}}
  @SubscribeMessage("chat:message")async message(@MessageBody()body:SocketMessageDto,@ConnectedSocket()socket:AuthSocket){try{const conversation=await this.room(body,socket.data.user);if(!socket.rooms.has(`conversation:${conversation.id}`))return{ok:false,status:403,message:"Debes entrar a la sala autorizada"};const result=await this.chat.postIdempotent(conversation.id,socket.data.user.id,body.clientMessageId,body.contenido.trim());if(result.created)await this.emitAuthorized(conversation,"chat:message",result.message);return{ok:true,message:result.message,duplicate:!result.created};}catch(error){return{ok:false,status:403,message:error instanceof Error?error.message:"No se pudo enviar"};}}
  @SubscribeMessage("chat:read")async read(@MessageBody()body:RoomDto,@ConnectedSocket()socket:AuthSocket){try{const conversation=await this.room(body,socket.data.user);await this.chat.read(conversation.id,socket.data.user.id);return{ok:true};}catch{return{ok:false,status:403};}}
  @SubscribeMessage("chat:unread")unread(@ConnectedSocket()socket:AuthSocket){return this.chat.unread(socket.data.user);}
}
