import * as argon2 from "argon2";
import { PrismaService } from "../src/prisma.service";

const databaseUrl = new URL(process.env.DATABASE_URL ?? "");
if (!["localhost", "127.0.0.1"].includes(databaseUrl.hostname) || databaseUrl.port !== "56532" || databaseUrl.pathname !== "/sinertegia_test") {
  throw new Error("El escenario Android QA solo admite localhost:56532/sinertegia_test.");
}
const password = process.env.ANDROID_QA_PASSWORD;
if (!password || password.length < 12) throw new Error("Define ANDROID_QA_PASSWORD con al menos 12 caracteres ficticios.");

async function main() {
 const prisma = new PrismaService();
 await prisma.$connect();
 try {
  if (process.env.ANDROID_QA_CLEANUP === "1") {
    const user = await prisma.usuario.findUnique({ where: { correo: "qa-android-admin@integration.test" } });
    const client = await prisma.cliente.findFirst({ where: { nombre: "QA-AUTO Android Empresa A" } });
    const projects = client ? await prisma.proyecto.findMany({ where: { clienteId: client.id }, select: { id: true } }) : [];
    const projectIds = projects.map(item => item.id);
    const requests = await prisma.solicitud.findMany({ where: { proyectoId: { in: projectIds } }, select: { id: true } });
    const requestIds = requests.map(item => item.id);
    const deliverables = await prisma.entregable.findMany({ where: { proyectoId: { in: projectIds } }, select: { id: true } });
    const deliverableIds = deliverables.map(item => item.id);
    const versions = await prisma.entregableVersion.findMany({ where: { entregableId: { in: deliverableIds } }, select: { id: true, archivoId: true } });
    const versionIds = versions.map(item => item.id);
    const fileIds = versions.map(item => item.archivoId);
    const meetings = await prisma.reunion.findMany({ where: { proyectoId: { in: projectIds } }, select: { id: true } });
    const entityIds = [client?.id, ...projectIds, ...requestIds, ...deliverableIds, ...meetings.map(item => item.id)].filter((id): id is string => Boolean(id));
    await prisma.$transaction(async tx => {
      await tx.notificacion.deleteMany({ where: { OR: [
        ...(user ? [{ destinatarioId: user.id }] : []), { proyectoId: { in: projectIds } },
        { solicitudId: { in: requestIds } }, { entregableId: { in: deliverableIds } },
      ] } });
      await tx.auditoriaEvento.deleteMany({ where: { OR: [
        ...(user ? [{ actorId: user.id }] : []), { entidadId: { in: entityIds } },
      ] } });
      await tx.respuestaEntregable.deleteMany({ where: { versionId: { in: versionIds } } });
      await tx.entregableVersion.deleteMany({ where: { id: { in: versionIds } } });
      await tx.entregable.deleteMany({ where: { id: { in: deliverableIds } } });
      await tx.archivo.deleteMany({ where: { id: { in: fileIds } } });
      await tx.solicitudComentario.deleteMany({ where: { solicitudId: { in: requestIds } } });
      await tx.solicitud.deleteMany({ where: { id: { in: requestIds } } });
      await tx.reunion.deleteMany({ where: { proyectoId: { in: projectIds } } });
      await tx.proyecto.updateMany({ where: { id: { in: projectIds } }, data: { responsableId: null } });
      await tx.proyectoMiembro.deleteMany({ where: { proyectoId: { in: projectIds } } });
      await tx.proyecto.deleteMany({ where: { id: { in: projectIds } } });
      if (client) {
        await tx.recuperacionPasswordCliente.deleteMany({ where: { cuenta: { clienteId: client.id } } });
        await tx.sesionCliente.deleteMany({ where: { cuenta: { clienteId: client.id } } });
        await tx.cuentaCliente.deleteMany({ where: { clienteId: client.id } });
        await tx.invitacionCliente.deleteMany({ where: { clienteId: client.id } });
        await tx.contactoCliente.deleteMany({ where: { clienteId: client.id } });
        await tx.cliente.delete({ where: { id: client.id } });
      }
      if (user) {
        await tx.sesion.deleteMany({ where: { usuarioId: user.id } });
        await tx.usuarioRol.deleteMany({ where: { usuarioId: user.id } });
        await tx.usuario.delete({ where: { id: user.id } });
      }
    });
    console.log(JSON.stringify({ cleaned: true }));
    return;
  }
  const role = await prisma.rol.upsert({
    where: { codigo: "ADMIN" }, update: {}, create: { codigo: "ADMIN", nombre: "Administrador" },
  });
  const passwordHash = await argon2.hash(password);
  const admin = await prisma.usuario.upsert({
    where: { correo: "qa-android-admin@integration.test" },
    update: { nombre: "QA Android Admin", passwordHash, activo: true },
    create: { nombre: "QA Android Admin", correo: "qa-android-admin@integration.test", passwordHash, roles: { create: { rolId: role.id } } },
  });
  await prisma.usuarioRol.upsert({
    where: { usuarioId_rolId: { usuarioId: admin.id, rolId: role.id } },
    update: {}, create: { usuarioId: admin.id, rolId: role.id },
  });

  const client = await prisma.cliente.findFirst({ where: { nombre: "QA-AUTO Android Empresa A" } })
    ?? await prisma.cliente.create({ data: { nombre: "QA-AUTO Android Empresa A" } });
  const contact = await prisma.contactoCliente.upsert({
    where: { clienteId_correo: { clienteId: client.id, correo: "qa-android-client@integration.test" } },
    update: { nombre: "QA Android Cliente", activo: true },
    create: { clienteId: client.id, nombre: "QA Android Cliente", correo: "qa-android-client@integration.test" },
  });
  await prisma.cuentaCliente.upsert({
    where: { contactoId: contact.id },
    update: { passwordHash, activo: true },
    create: { clienteId: client.id, contactoId: contact.id, passwordHash },
  });
  let project = await prisma.proyecto.findFirst({ where: { clienteId: client.id, nombre: "QA-AUTO Proyecto sin avance oficial" } });
  if (!project) project = await prisma.proyecto.create({
    data: { clienteId: client.id, creadoPorId: admin.id, nombre: "QA-AUTO Proyecto sin avance oficial", estado: "ACTIVE" },
  });
  await prisma.proyectoMiembro.upsert({
    where: { proyectoId_usuarioId: { proyectoId: project.id, usuarioId: admin.id } },
    update: { activo: true, leftAt: null }, create: { proyectoId: project.id, usuarioId: admin.id },
  });
  if (project.responsableId !== admin.id) await prisma.proyecto.update({ where: { id: project.id }, data: { responsableId: admin.id } });

  console.log(JSON.stringify({ clientEmail: contact.correo, projectId: project.id }));
 } finally {
   await prisma.onModuleDestroy();
 }
}

void main();
