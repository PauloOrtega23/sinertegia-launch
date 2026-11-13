import "reflect-metadata";
import assert from "node:assert/strict";
import test from "node:test";
import { ArgumentMetadata, HttpException, ParseUUIDPipe, ValidationPipe } from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants";
import type { ExecutionContext } from "@nestjs/common";
import { AuthGuard, type AuthUser } from "../auth/auth.guard";
import { ClientsController, ClientsQueryDto, CreateClientDto, UpdateClientDto } from "./clients.controller";

const clientId = "5f66f896-7b98-4c49-a624-08e8095cd606";
const member: AuthUser = { id: "1f66f896-7b98-4c49-a624-08e8095cd606", nombre: "Integrante", correo: "member@example.test", roles: ["INTEGRANTE"], puedeCrearProyectos: false };
const admin: AuthUser = { ...member, roles: ["ADMIN"] };
const requestFor = (user: AuthUser) => ({ user }) as never;

function controllerWithMissingClient() {
  const prisma = {
    cliente: {
      create: async () => { throw new Error("No debe crear datos en esta prueba"); },
      update: async () => { throw new Error("No debe actualizar datos en esta prueba"); },
      findUnique: async () => null,
    },
    $transaction: async (operation: (tx: never) => Promise<unknown>) => operation(prisma as never),
  };
  const audit = { record: async () => undefined };
  return new ClientsController(prisma as never, audit as never);
}

async function expectHttpStatus(status: number, operation: () => Promise<unknown>) {
  await assert.rejects(operation, (error: unknown) => error instanceof HttpException && error.getStatus() === status);
}

test("Clientes aplica AuthGuard a todo el controlador", () => {
  const guards = Reflect.getMetadata(GUARDS_METADATA, ClientsController) as unknown[];
  assert.ok(guards.includes(AuthGuard));
});

test("usuario no ADMIN recibe 403 al crear, editar y cambiar estado", async () => {
  const controller = controllerWithMissingClient();
  await expectHttpStatus(403, () => controller.create({ nombre: "Empresa de prueba" }, requestFor(member)));
  await expectHttpStatus(403, () => controller.update(clientId, { nombre: "Cambio" }, requestFor(member)));
  await expectHttpStatus(403, () => controller.status(clientId, { activo: false }, requestFor(member)));
});

test("cliente inexistente recibe 404 en detalle, edición y cambio de estado", async () => {
  const controller = controllerWithMissingClient();
  await expectHttpStatus(404, () => controller.detail(clientId));
  await expectHttpStatus(404, () => controller.update(clientId, { nombre: "Cambio" }, requestFor(admin)));
  await expectHttpStatus(404, () => controller.status(clientId, { activo: false }, requestFor(admin)));
});

test("actualización vacía recibe 400 antes de consultar o modificar datos", async () => {
  const controller = controllerWithMissingClient();
  await expectHttpStatus(400, () => controller.update(clientId, {}, requestFor(admin)));
});

test("DTO y UUID rechazan filtros, entradas y UUID inválidos", async () => {
  const validation = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
  const queryMetadata: ArgumentMetadata = { type: "query", metatype: ClientsQueryDto };
  const createMetadata: ArgumentMetadata = { type: "body", metatype: CreateClientDto };
  await expectHttpStatus(400, () => validation.transform({ active: "yes" }, queryMetadata));
  await expectHttpStatus(400, () => validation.transform({ nombre: "   " }, createMetadata));
  const uuidPipe = new ParseUUIDPipe();
  await expectHttpStatus(400, () => uuidPipe.transform("no-es-uuid", { type: "param", data: "id", metatype: String }));
});

test("AuthGuard rechaza solicitudes sin token con 401", async () => {
  const request = { headers: {} };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  const guard = new AuthGuard({} as never, {} as never);
  await expectHttpStatus(401, () => guard.canActivate(context));
});

test("UpdateClientDto admite null para limpiar campos opcionales", async () => {
  const validation = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
  const result = await validation.transform(
    { correoContacto: "", telefono: "" },
    { type: "body", metatype: UpdateClientDto },
  ) as UpdateClientDto;
  assert.equal(result.correoContacto, null);
  assert.equal(result.telefono, null);
});
