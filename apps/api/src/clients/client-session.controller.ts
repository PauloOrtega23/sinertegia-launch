import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { PrismaService } from "../prisma.service";
import { ClientAuthGuard, type ClientSession } from "./client-auth.guard";

@ApiTags("client-session") @ApiBearerAuth() @UseGuards(ClientAuthGuard) @Controller("client")
export class ClientSessionController {
  constructor(private readonly prisma: PrismaService) {}
  @Get("me")
  async me(@Req() req: Request & { clientSession: ClientSession }) {
    const account = await this.prisma.cuentaCliente.findFirstOrThrow({ where: { id: req.clientSession.accountId, clienteId: req.clientSession.clienteId }, include: { contacto: { select: { id: true, nombre: true, correo: true, telefono: true, cargo: true } }, cliente: { select: { id: true, nombre: true } } } });
    return { cliente: account.cliente, contacto: account.contacto };
  }
}
