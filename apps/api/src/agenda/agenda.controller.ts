import { BadRequestException, Controller, Get, Query, Req, UseGuards } from "@nestjs/common";
import { IsIn, IsOptional, Matches } from "class-validator";
import type { Request } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { PrismaService } from "../prisma.service";
import { endOfAgendaDay } from "./agenda-range";

class AgendaQueryDto {
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) from?: string;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) to?: string;
  @IsOptional() @IsIn(["all", "projects", "tasks", "events"]) type?: "all" | "projects" | "tasks" | "events";
}
function date(value:string){const parsed=new Date(`${value}T00:00:00.000Z`);if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==value)throw new BadRequestException("Rango de agenda inválido");return parsed;}

@ApiTags("agenda") @ApiBearerAuth() @UseGuards(AuthGuard) @Controller("agenda")
export class AgendaController {
  constructor(private readonly prisma:PrismaService){}
  @Get()
  async list(@Query() query:AgendaQueryDto,@Req() req:Request&{user:AuthUser}){
    const now=new Date();const from=query.from?date(query.from):new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1));const to=query.to?date(query.to):new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+2,0));
    if(to<from||to.getTime()-from.getTime()>370*86_400_000)throw new BadRequestException("El rango de agenda debe ser válido y no superar 370 días");
    const endOfDay=endOfAgendaDay(to);
    const admin=req.user.roles.includes("ADMIN");const scope=admin?{}:{miembros:{some:{usuarioId:req.user.id,activo:true}}};const type=query.type??"all";
    const [projects,tasks,events,meetings]=await Promise.all([
      type==="all"||type==="projects"?this.prisma.proyecto.findMany({where:{...scope,archivedAt:null,fechaFinEstimada:{gte:from,lte:endOfDay}},select:{id:true,nombre:true,fechaFinEstimada:true,cliente:{select:{nombre:true}}}}):[],
      type==="all"||type==="tasks"?this.prisma.tarea.findMany({where:{proyecto:scope,OR:[{fechaLimite:{gte:from,lte:endOfDay}},{fechaLimite:null,fechaFinEstimada:{gte:from,lte:endOfDay}}]},select:{id:true,titulo:true,fechaLimite:true,fechaFinEstimada:true,estado:true,proyecto:{select:{id:true,nombre:true}}}}):[],
      type==="all"||type==="events"?this.prisma.evento.findMany({where:{proyecto:scope,iniciaEn:{lte:endOfDay},terminaEn:{gte:from}},select:{id:true,titulo:true,tipo:true,iniciaEn:true,terminaEn:true,proyecto:{select:{id:true,nombre:true}}}}):[],
      type==="all"||type==="events"?this.prisma.reunion.findMany({where:{proyecto:scope,estado:"CONFIRMED",OR:[{inicioAlternativo:{gte:from,lte:endOfDay}},{inicioAlternativo:null,inicioPropuesto:{gte:from,lte:endOfDay}}]},select:{id:true,titulo:true,inicioPropuesto:true,finPropuesto:true,inicioAlternativo:true,finAlternativo:true,proyecto:{select:{id:true,nombre:true}}}}):[],
    ]);
    const items=[...projects.map(item=>({id:item.id,type:"PROJECT" as const,title:item.nombre,start:item.fechaFinEstimada!,end:null,context:item.cliente.nombre,href:`/projects/${item.id}`})),...tasks.map(item=>({id:item.id,type:"TASK" as const,title:item.titulo,start:item.fechaLimite??item.fechaFinEstimada!,end:null,context:item.proyecto.nombre,href:`/tasks/${item.id}`,state:item.estado})),...events.map(item=>({id:item.id,type:"EVENT" as const,title:item.titulo,start:item.iniciaEn,end:item.terminaEn,context:item.proyecto.nombre,href:`/projects/${item.proyecto.id}`,eventType:item.tipo})),...meetings.map(item=>({id:item.id,type:"EVENT" as const,title:item.titulo,start:item.inicioAlternativo??item.inicioPropuesto,end:item.finAlternativo??item.finPropuesto,context:item.proyecto.nombre,href:"/meetings",eventType:"MEETING"}))].sort((a,b)=>a.start.getTime()-b.start.getTime());
    return{from,to,type,items};
  }
}
