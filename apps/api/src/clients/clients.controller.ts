import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsBoolean, IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import type { Request } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuditService } from "../audit.service";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { PrismaService } from "../prisma.service";

const trimText = ({ value }: { value: unknown }) => typeof value === "string" ? value.trim() : value;
const trimOptionalText = ({ value }: { value: unknown }) => typeof value === "string" ? value.trim() || null : value;

export class CreateClientDto {
  @Transform(trimText) @IsString() @IsNotEmpty() @MaxLength(160) nombre!: string;
  @Transform(trimOptionalText) @IsOptional() @IsEmail() @MaxLength(160) correoContacto?: string | null;
  @Transform(trimOptionalText) @IsOptional() @IsString() @MaxLength(25) telefono?: string | null;
}

export class UpdateClientDto {
  @Transform(trimText) @IsOptional() @IsString() @IsNotEmpty() @MaxLength(160) nombre?: string;
  @Transform(trimOptionalText) @IsOptional() @IsEmail() @MaxLength(160) correoContacto?: string | null;
  @Transform(trimOptionalText) @IsOptional() @IsString() @MaxLength(25) telefono?: string | null;
}

export class ClientStatusDto { @IsBoolean() activo!: boolean; }
export class ClientsQueryDto {
  @IsOptional() @IsString() @MaxLength(160) q?: string;
  @IsOptional() @IsIn(["true", "false"]) active?: "true" | "false";
}

const adminOnly = (user: AuthUser) => {
  if (!user.roles.includes("ADMIN")) throw new ForbiddenException("Esta operación requiere rol administrador");
};

@ApiTags("clients") @ApiBearerAuth() @UseGuards(AuthGuard) @Controller("clients")
export class ClientsController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private async findClient(id: string) {
    const item = await this.prisma.cliente.findUnique({
      where: { id },
      include: { proyectos: { where: { archivedAt: null }, orderBy: { createdAt: "desc" } } },
    });
    if (!item) throw new NotFoundException("Cliente no encontrado");
    return item;
  }

  @Get()
  async list(@Query() query: ClientsQueryDto) {
    const where = {
      ...(query.active === undefined ? {} : { activo: query.active === "true" }),
      ...(query.q ? { nombre: { contains: query.q, mode: "insensitive" as const } } : {}),
    };
    return { data: await this.prisma.cliente.findMany({ where, orderBy: { nombre: "asc" }, take: 100 }) };
  }

  @Post()
  async create(@Body() body: CreateClientDto, @Req() req: Request & { user: AuthUser }) {
    adminOnly(req.user);
    return this.prisma.$transaction(async tx => {
      const item = await tx.cliente.create({ data: body });
      await this.audit.record(req.user.id, "CREATE", "Cliente", item.id, { nombre: item.nombre }, tx);
      return item;
    });
  }

  @Get(":id")
  async detail(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.findClient(id);
  }

  @Patch(":id")
  async update(@Param("id", new ParseUUIDPipe()) id: string, @Body() body: UpdateClientDto, @Req() req: Request & { user: AuthUser }) {
    adminOnly(req.user);
    const data = Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
    if (!Object.keys(data).length) throw new BadRequestException("Indica al menos un campo para actualizar");
    await this.findClient(id);
    return this.prisma.$transaction(async tx => {
      const item = await tx.cliente.update({ where: { id }, data });
      await this.audit.record(req.user.id, "UPDATE", "Cliente", id, data, tx);
      return item;
    });
  }

  @Patch(":id/status")
  async status(@Param("id", new ParseUUIDPipe()) id: string, @Body() body: ClientStatusDto, @Req() req: Request & { user: AuthUser }) {
    adminOnly(req.user);
    await this.findClient(id);
    return this.prisma.$transaction(async tx => {
      const item = await tx.cliente.update({ where: { id }, data: body });
      await this.audit.record(req.user.id, "STATUS", "Cliente", id, body, tx);
      return item;
    });
  }
}
