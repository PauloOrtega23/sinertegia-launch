import { Injectable } from "@nestjs/common";
import type { Prisma } from "./generated/prisma/client";
import { PrismaService } from "./prisma.service";

type AuditWriter = Pick<PrismaService, "auditoriaEvento"> | Prisma.TransactionClient;

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(actorId: string | undefined, accion: string, entidadTipo: string, entidadId: string, datosNuevos?: object, writer: AuditWriter = this.prisma) {
    await writer.auditoriaEvento.create({ data: { actorId, accion, entidadTipo, entidadId, datosNuevos } });
  }
}
