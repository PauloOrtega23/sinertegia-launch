import "reflect-metadata";
import assert from "node:assert/strict";
import test from "node:test";
import { ArgumentMetadata, HttpException, ValidationPipe } from "@nestjs/common";
import type { AuthUser } from "../auth/auth.guard";
import { ProjectDto, ProjectsController } from "./projects.controller";

const userId = "1f66f896-7b98-4c49-a624-08e8095cd606";
const clientId = "2f66f896-7b98-4c49-a624-08e8095cd606";
const projectId = "3f66f896-7b98-4c49-a624-08e8095cd606";
const member: AuthUser = { id: userId, nombre: "Integrante", correo: "member@example.test", roles: ["INTEGRANTE"], puedeCrearProyectos: false };
const requestFor = (user: AuthUser) => ({ user }) as never;

async function expectStatus(status: number, operation: () => Promise<unknown>) {
  await assert.rejects(operation, (error: unknown) => error instanceof HttpException && error.getStatus() === status);
}

test("integrante sin permiso adicional no puede crear proyectos", async () => {
  const controller = new ProjectsController({} as never, {} as never);
  await expectStatus(403, () => controller.create({ clienteId: clientId, responsableId: userId, nombre: "Proyecto" }, requestFor(member)));
});

test("creación registra responsable y auditoría en la misma transacción", async () => {
  const transactionClient = {
    proyecto: {
      create: async () => ({ id: projectId, nombre: "Proyecto" }),
      update: async () => ({ id: projectId, nombre: "Proyecto", responsableId: userId }),
    },
    proyectoMiembro: { create: async () => ({ proyectoId: projectId, usuarioId: userId }) },
  };
  const prisma = {
    cliente: { findUnique: async () => ({ id: clientId, activo: true }) },
    usuario: { findUnique: async () => ({ id: userId, activo: true }) },
    $transaction: async (operation: (tx: typeof transactionClient) => Promise<unknown>) => operation(transactionClient),
  };
  let auditWriter: unknown;
  const audit = { record: async (...args: unknown[]) => { auditWriter = args[5]; } };
  const controller = new ProjectsController(prisma as never, audit as never);

  const result = await controller.create(
    { clienteId: clientId, responsableId: userId, nombre: "Proyecto" },
    requestFor({ ...member, puedeCrearProyectos: true }),
  );

  assert.equal(result.responsableId, userId);
  assert.equal(auditWriter, transactionClient);
});

test("rango de fechas inválido se rechaza con 400", async () => {
  const prisma = {
    cliente: { findUnique: async () => ({ id: clientId, activo: true }) },
    usuario: { findUnique: async () => ({ id: userId, activo: true }) },
  };
  const controller = new ProjectsController(prisma as never, {} as never);
  await expectStatus(400, () => controller.create(
    { clienteId: clientId, responsableId: userId, nombre: "Proyecto", fechaInicio: "2026-12-10", fechaFinEstimada: "2026-12-01" },
    requestFor({ ...member, puedeCrearProyectos: true }),
  ));
});

test("DTO exige cliente, responsable y nombre", async () => {
  const validation = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
  const metadata: ArgumentMetadata = { type: "body", metatype: ProjectDto };
  await expectStatus(400, () => validation.transform({ nombre: "Proyecto" }, metadata));
});


test("listado distingue proyectos a mi cargo y donde participo sin mezclar resultados", async () => {
  const calls: unknown[] = [];
  const prisma = {
    proyecto: {
      findMany: async (args: { where: unknown }) => { calls.push(args.where); return []; },
      count: async (args: { where: unknown }) => { calls.push(args.where); return 2; },
    },
    $transaction: async (queries: Array<Promise<unknown>>) => Promise.all(queries),
  };
  const controller = new ProjectsController(prisma as never, {} as never);
  const lead = await controller.list({ scope: "lead" }, requestFor(member));
  assert.equal(lead.meta.total, 2);
  assert.deepEqual(lead.scopeCounts, { lead: 2, member: 2 });
  assert.equal((calls[0] as { responsableId: string }).responsableId, userId);
  calls.length = 0;
  await controller.list({ scope: "member" }, requestFor(member));
  const where = calls[0] as { responsableId: { not: string }; miembros: { some: { usuarioId: string } } };
  assert.deepEqual(where.responsableId, { not: userId });
  assert.equal(where.miembros.some.usuarioId, userId);
});
