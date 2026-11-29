import assert from "node:assert/strict";
import test from "node:test";
import { DashboardController } from "./dashboard.controller";

function dashboardPrisma() {
  const calls: Array<{ name: string; args: unknown }> = [];
  const capture = (name: string, result: unknown) => (args: unknown) => { calls.push({ name, args }); return Promise.resolve(result); };
  return {
    calls,
    prisma: {
      tarea: { count: capture("taskCount", 0), findMany: capture("priorityTasks", []), groupBy: capture("taskGroups", []) },
      proyecto: { count: capture("projectCount", 0), findMany: capture("attentionProjects", []) },
      solicitud: { count: capture("requestCount", 0), findMany: capture("requests", []) },
      evento: { count: capture("meetingCount", 0), findMany: capture("meetings", []) },
      reunion: { count: capture("confirmedMeetingCount", 0), findMany: capture("confirmedMeetings", []) },
      auditoriaEvento: { count: capture("activityCount", 0), findMany: capture("activity", []) },
    },
  };
}

test("ADMIN recibe alcance de portafolio", async () => {
  const fake = dashboardPrisma();
  const controller = new DashboardController(fake.prisma as never);
  const result = await controller.overview({ user: { id: "admin-id", nombre: "Admin", correo: "admin@example.test", roles: ["ADMIN"] } } as never);
  assert.equal(result.scope, "PORTFOLIO");
  const priority = fake.calls.find((call) => call.name === "priorityTasks")?.args as { where: Record<string, unknown> };
  assert.equal("responsableId" in priority.where, false);
  const activity = fake.calls.find((call) => call.name === "activity")?.args as { where: Record<string, unknown> };
  assert.deepEqual(activity.where, {});
});

test("INTEGRANTE queda limitado a asignaciones, membresías y auditoría propia", async () => {
  const fake = dashboardPrisma();
  const controller = new DashboardController(fake.prisma as never);
  const result = await controller.overview({ user: { id: "member-id", nombre: "Miembro", correo: "member@example.test", roles: ["INTEGRANTE"] } } as never);
  assert.equal(result.scope, "PERSONAL");
  const priority = fake.calls.find((call) => call.name === "priorityTasks")?.args as { where: { responsableId?: string } };
  assert.equal(priority.where.responsableId, "member-id");
  const activity = fake.calls.find((call) => call.name === "activity")?.args as { where: { actorId?: string } };
  assert.equal(activity.where.actorId, "member-id");
  const requests = fake.calls.find((call) => call.name === "requests")?.args as { where: { proyecto?: { miembros?: { some?: { usuarioId?: string } } } } };
  assert.equal(requests.where.proyecto?.miembros?.some?.usuarioId, "member-id");
});

test("feed pagina solicitudes sin ampliar el alcance de INTEGRANTE", async () => {
  const fake = dashboardPrisma();
  const controller = new DashboardController(fake.prisma as never);
  const result = await controller.feed(
    { section: "requests", page: 2, pageSize: 3 },
    { user: { id: "member-id", nombre: "Miembro", correo: "member@example.test", roles: ["INTEGRANTE"] } } as never,
  );
  assert.equal(result.meta.page, 2);
  assert.equal(result.meta.pageSize, 3);
  const request = fake.calls.find((call) => call.name === "requests")?.args as {
    where: { proyecto?: { miembros?: { some?: { usuarioId?: string; activo?: boolean } } } };
    skip: number;
    take: number;
  };
  assert.equal(request.where.proyecto?.miembros?.some?.usuarioId, "member-id");
  assert.equal(request.where.proyecto?.miembros?.some?.activo, true);
  assert.equal(request.skip, 3);
  assert.equal(request.take, 3);
});

test("feed de actividad conserva la restriccion al actor para INTEGRANTE", async () => {
  const fake = dashboardPrisma();
  const controller = new DashboardController(fake.prisma as never);
  await controller.feed(
    { section: "activity", page: 1, pageSize: 10 },
    { user: { id: "member-id", nombre: "Miembro", correo: "member@example.test", roles: ["INTEGRANTE"] } } as never,
  );
  const activity = fake.calls.find((call) => call.name === "activity")?.args as { where: { actorId?: string } };
  assert.equal(activity.where.actorId, "member-id");
});

test("feed de reuniones limita eventos y propuestas a la membresia de INTEGRANTE", async () => {
  const fake = dashboardPrisma();
  const controller = new DashboardController(fake.prisma as never);
  await controller.feed(
    { section: "meetings", page: 1, pageSize: 10 },
    { user: { id: "member-id", nombre: "Miembro", correo: "member@example.test", roles: ["INTEGRANTE"] } } as never,
  );
  const events = fake.calls.find((call) => call.name === "meetings")?.args as { where: { OR?: Array<Record<string, unknown>> } };
  const meetings = fake.calls.find((call) => call.name === "confirmedMeetings")?.args as { where: { proyecto?: { miembros?: { some?: { usuarioId?: string } } } } };
  assert.ok(events.where.OR?.some((rule) => "organizadorId" in rule));
  assert.equal(meetings.where.proyecto?.miembros?.some?.usuarioId, "member-id");
});

test("feed de ADMIN mantiene alcance de portafolio sin filtro de membresia", async () => {
  const fake = dashboardPrisma();
  const controller = new DashboardController(fake.prisma as never);
  await controller.feed(
    { section: "attentionProjects", page: 1, pageSize: 10 },
    { user: { id: "admin-id", nombre: "Admin", correo: "admin@example.test", roles: ["ADMIN"] } } as never,
  );
  const projects = fake.calls.find((call) => call.name === "attentionProjects")?.args as { where: Record<string, unknown> };
  assert.equal("miembros" in projects.where, false);
});
