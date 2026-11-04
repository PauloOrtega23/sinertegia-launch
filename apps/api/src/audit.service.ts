import { Injectable } from "@nestjs/common";
import { PrismaService } from "./prisma.service";

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(actorId: string | undefined, accion: string, entidadTipo: string, entidadId: string, datosNuevos?: object) {
    await this.prisma.auditoriaEvento.create({ data: { actorId, accion, entidadTipo, entidadId, datosNuevos } });
  }
}
