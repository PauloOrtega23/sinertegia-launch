import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Prisma } from "./generated/prisma/client";
import { PrismaService } from "./prisma.service";
@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get() health() { return { status: "ok", service: "sinertegia-api", version: "0.1.0" }; }

  @Get("ready")
  async ready() {
    try {
      await Promise.all([
        this.prisma.usuario.count(),
        this.prisma.conversacionChat.count(),
        this.prisma.reunion.count(),
        this.prisma.respuestaEntregable.count(),
        this.prisma.recuperacionPasswordCliente.count(),
        this.prisma.sesionCliente.count(),
      ]);
      return { status: "ok", service: "sinertegia-api", version: "0.1.0", database: "ready" };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2021", "P2022"].includes(error.code)) {
        throw new ServiceUnavailableException("El esquema de la base de datos no está actualizado. Ejecuta prisma migrate status antes de iniciar la aplicación.");
      }
      throw new ServiceUnavailableException("La base de datos no está disponible para la API.");
    }
  }
}
