
import {
  Body,
  Controller,
  Post,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ApiTags } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsEmail, IsString, MinLength } from "class-validator";
import * as argon2 from "argon2";
import { PrismaService } from "../prisma.service";

// Normaliza el correo electrónico antes de validarlo.
const trim = ({ value }: { value: unknown }) =>
  typeof value === "string"
    ? value.trim().toLowerCase()
    : value;

class MobileLoginDto {
  @Transform(trim)
  @IsEmail()
  correo!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}

/**
 * Autenticación móvil para contactos de clientes.
 *
 * Reglas:
 * - El correo debe pertenecer a un único contacto activo.
 * - El cliente y su cuenta deben estar activos.
 * - La contraseña se valida mediante Argon2.
 * - Se devuelve un error genérico si las credenciales son inválidas.
 * - El JWT identifica explícitamente al usuario como CLIENT.
 * - El token expira después de 15 minutos.
 *
 * Los permisos de acceso deben verificarse también en
 * los guards de los endpoints protegidos.
 */
@ApiTags("client-mobile-auth")
@Controller("client-auth/mobile")
export class ClientMobileAuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  @Post("login")
  async login(@Body() body: MobileLoginDto) {
    const contacts = await this.prisma.contactoCliente.findMany({
      where: {
        correo: body.correo,
        activo: true,
        cliente: {
          activo: true,
        },
        cuenta: {
          is: {
            activo: true,
          },
        },
      },
      include: {
        cuenta: true,
      },
      take: 2,
    });

    // Verificar que exista exactamente un contacto válido.
    if (contacts.length !== 1 || !contacts[0].cuenta) {
      throw new UnauthorizedException(
        "Credenciales inválidas o cuenta no disponible",
      );
    }

    const account = contacts[0].cuenta;

    // Verificar la contraseña con Argon2.
    const passwordValida = await argon2.verify(
      account.passwordHash,
      body.password,
    );

    if (!passwordValida) {
      throw new UnauthorizedException(
        "Credenciales inválidas o cuenta no disponible",
      );
    }

    // Generar un JWT con expiración explícita de 15 minutos.
    const accessToken = await this.jwt.signAsync(
      {
        sub: account.id,
        kind: "CLIENT",
        clienteId: account.clienteId,
        version: account.sessionVersion,
      },
      {
        expiresIn: "15m",
      },
    );

    return {
      accessToken,
      tokenType: "Bearer",
      expiresIn: 900,
    };
  }
}