import { Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { ClientAuthGuard, type ClientSession } from "../clients/client-auth.guard";
import { PrismaService } from "../prisma.service";

@ApiTags("client-notifications")
@ApiBearerAuth()
@UseGuards(ClientAuthGuard)
@Controller("client/notifications")
export class ClientNotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Req() req: Request & { clientSession: ClientSession }) {
    const data = await this.prisma.notificacionCliente.findMany({
      where: { destinatarioCuentaId: req.clientSession.accountId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { data };
  }

  @Patch(":id/read")
  async markRead(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Req() req: Request & { clientSession: ClientSession },
  ) {
    const item = await this.prisma.notificacionCliente.findFirst({
      where: { id, destinatarioCuentaId: req.clientSession.accountId },
    });
    if (!item) throw new NotFoundException("Notificación no encontrada");
    return this.prisma.notificacionCliente.update({
      where: { id },
      data: { leidaEn: item.leidaEn ?? new Date() },
    });
  }
}
