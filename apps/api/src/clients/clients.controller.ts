import { Body, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards, ForbiddenException } from "@nestjs/common";
import { IsBoolean, IsEmail, IsOptional, IsString, MaxLength } from "class-validator";
import type { Request } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuditService } from "../audit.service";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { PrismaService } from "../prisma.service";

class ClientDto { @IsString() @MaxLength(160) nombre!: string; @IsOptional() @IsEmail() correoContacto?: string; @IsOptional() @IsString() @MaxLength(25) telefono?: string; }
class ClientStatusDto { @IsBoolean() activo!: boolean; }
const adminOnly = (user: AuthUser) => { if (!user.roles.includes("ADMIN")) throw new ForbiddenException("Esta operación requiere rol administrador"); };

@ApiTags("clients") @ApiBearerAuth() @UseGuards(AuthGuard) @Controller("clients")
export class ClientsController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}
  @Get() async list(@Query("q") q = "", @Query("active") active?: string) {
    const where = { ...(active === undefined ? {} : { activo: active === "true" }), ...(q ? { nombre: { contains: q, mode: "insensitive" as const } } : {}) };
    return { data: await this.prisma.cliente.findMany({ where, orderBy: { nombre: "asc" }, take: 100 }) };
  }
  @Post() async create(@Body() body: ClientDto, @Req() req: Request & { user: AuthUser }) { adminOnly(req.user); const item = await this.prisma.cliente.create({ data: body }); await this.audit.record(req.user.id, "CREATE", "Cliente", item.id, { nombre: item.nombre }); return item; }
  @Get(":id") async detail(@Param("id") id: string) { const item = await this.prisma.cliente.findUnique({ where: { id }, include: { proyectos: { where: { archivedAt: null }, orderBy: { createdAt: "desc" } } } }); if (!item) throw new NotFoundException("Cliente no encontrado"); return item; }
  @Patch(":id") async update(@Param("id") id: string, @Body() body: ClientDto, @Req() req: Request & { user: AuthUser }) { adminOnly(req.user); const item = await this.prisma.cliente.update({ where: { id }, data: body }); await this.audit.record(req.user.id, "UPDATE", "Cliente", id, body); return item; }
  @Patch(":id/status") async status(@Param("id") id: string, @Body() body: ClientStatusDto, @Req() req: Request & { user: AuthUser }) { adminOnly(req.user); const item = await this.prisma.cliente.update({ where: { id }, data: body }); await this.audit.record(req.user.id, "STATUS", "Cliente", id, body); return item; }
}
