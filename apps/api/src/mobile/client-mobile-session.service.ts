import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import { randomBytes, randomUUID } from "node:crypto";
import { PrismaService } from "../prisma.service";

const ACCESS_TOKEN_SECONDS = 15 * 60;
const REFRESH_SESSION_SECONDS = 30 * 24 * 60 * 60;
const invalidSession = () =>
  new UnauthorizedException("Sesión de cliente no válida o expirada");

type ActiveClientAccount = {
  id: string;
  clienteId: string;
  contactoId: string;
  sessionVersion: number;
};

@Injectable()
export class ClientMobileSessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  private newCredential(
    accountId: string,
    familyId: string = randomUUID(),
    expiresAt: Date = new Date(Date.now() + REFRESH_SESSION_SECONDS * 1000),
  ) {
    const id = randomUUID();
    const secret = randomBytes(48).toString("base64url");
    return {
      id,
      accountId,
      familyId,
      secret,
      refreshToken: `${id}.${secret}`,
      expiresAt,
    };
  }

  private async accessToken(account: ActiveClientAccount) {
    return this.jwt.signAsync(
      {
        sub: account.id,
        kind: "CLIENT",
        clienteId: account.clienteId,
        version: account.sessionVersion,
      },
      { expiresIn: "15m" },
    );
  }

  private async response(
    account: ActiveClientAccount,
    credential: ReturnType<ClientMobileSessionService["newCredential"]>,
  ) {
    return {
      accessToken: await this.accessToken(account),
      refreshToken: credential.refreshToken,
      tokenType: "Bearer" as const,
      expiresIn: ACCESS_TOKEN_SECONDS,
      refreshExpiresIn: Math.max(
        0,
        Math.floor((credential.expiresAt.getTime() - Date.now()) / 1000),
      ),
    };
  }

  private async activeAccount(accountId: string) {
    const account = await this.prisma.cuentaCliente.findFirst({
      where: {
        id: accountId,
        activo: true,
        cliente: { activo: true },
        contacto: { activo: true },
      },
      select: {
        id: true,
        clienteId: true,
        contactoId: true,
        sessionVersion: true,
      },
    });
    if (!account) throw invalidSession();
    return account;
  }

  async login(correo: string, password: string) {
    const contacts = await this.prisma.contactoCliente.findMany({
      where: {
        correo: correo.trim().toLowerCase(),
        activo: true,
        cliente: { activo: true },
        cuenta: { is: { activo: true } },
      },
      include: { cuenta: true },
      take: 2,
    });
    if (
      contacts.length !== 1 ||
      !contacts[0].cuenta ||
      !(await argon2.verify(contacts[0].cuenta.passwordHash, password))
    ) {
      throw new UnauthorizedException(
        "Credenciales inválidas o cuenta no disponible",
      );
    }
    return this.issue(contacts[0].cuenta.id);
  }

  async issue(accountId: string) {
    const account = await this.activeAccount(accountId);
    const credential = this.newCredential(account.id);
    await this.prisma.sesionCliente.create({
      data: {
        id: credential.id,
        cuentaId: account.id,
        familyId: credential.familyId,
        sessionVersion: account.sessionVersion,
        refreshTokenHash: await argon2.hash(credential.secret),
        expiresAt: credential.expiresAt,
      },
    });
    return this.response(account, credential);
  }

  async refresh(refreshToken: string) {
    const [id, secret, extra] = refreshToken.split(".");
    if (!id || !secret || extra) throw invalidSession();
    const existing = await this.prisma.sesionCliente.findUnique({
      where: { id },
      include: {
        cuenta: { include: { cliente: true, contacto: true } },
      },
    });
    if (!existing || !(await argon2.verify(existing.refreshTokenHash, secret))) {
      throw invalidSession();
    }

    const now = new Date();
    if (existing.revokedAt) {
      if (existing.rotatedAt) {
        await this.prisma.sesionCliente.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: now },
        });
      }
      throw invalidSession();
    }
    const account = existing.cuenta;
    if (
      existing.expiresAt <= now ||
      !account.activo ||
      !account.cliente.activo ||
      !account.contacto.activo ||
      existing.sessionVersion !== account.sessionVersion
    ) {
      await this.prisma.sesionCliente.updateMany({
        where: { cuentaId: account.id, revokedAt: null },
        data: { revokedAt: now },
      });
      throw invalidSession();
    }

    const next = this.newCredential(
      account.id,
      existing.familyId,
      existing.expiresAt,
    );
    const nextHash = await argon2.hash(next.secret);
    await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.sesionCliente.updateMany({
        where: { id: existing.id, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now, rotatedAt: now, lastUsedAt: now },
      });
      // Una renovación concurrente puede haber consumido el token. No se
      // revoca la familia aquí: Android serializa estas llamadas.
      if (consumed.count !== 1) throw invalidSession();
      await tx.sesionCliente.create({
        data: {
          id: next.id,
          cuentaId: account.id,
          familyId: next.familyId,
          sessionVersion: account.sessionVersion,
          refreshTokenHash: nextHash,
          expiresAt: next.expiresAt,
        },
      });
    });
    return this.response(account, next);
  }

  async logout(refreshToken: string) {
    const [id, secret, extra] = refreshToken.split(".");
    if (!id || !secret || extra) return { loggedOut: true };
    const session = await this.prisma.sesionCliente.findUnique({ where: { id } });
    if (
      session &&
      !session.revokedAt &&
      (await argon2.verify(session.refreshTokenHash, secret))
    ) {
      await this.prisma.sesionCliente.updateMany({
        where: { familyId: session.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { loggedOut: true };
  }
}
