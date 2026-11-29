import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsBoolean, IsEmail, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { Type } from "class-transformer";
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
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) page?: number;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) @Max(100) pageSize?: number;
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
      include: { proyectos: { orderBy: { createdAt: "desc" } }, _count: { select: { contactos: { where: { activo: true } }, observaciones: true, archivos: true } } },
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
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.cliente.findMany({
        where,
        orderBy: { nombre: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { _count: { select: { contactos: { where: { activo: true } }, proyectos: true } } },
      }),
      this.prisma.cliente.count({ where }),
    ]);
    return { data, meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } };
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
