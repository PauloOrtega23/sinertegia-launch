import "dotenv/config";
import * as argon2 from "argon2";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password || password.startsWith("CHANGE_ME") || password.length < 12) {
    throw new Error("Configura SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD (>=12 caracteres) en .env");
  }
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL no definida");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const role = await prisma.rol.upsert({ where: { codigo: "ADMIN" },
      update: {}, create: { codigo: "ADMIN", nombre: "Administrador" } });
    await prisma.rol.upsert({ where: { codigo: "INTEGRANTE" },
      update: {}, create: { codigo: "INTEGRANTE", nombre: "Integrante" } });
    const admin = await prisma.usuario.upsert({ where: { correo: email },
      update: { activo: true }, create: { correo: email, nombre: "Administrador de prueba",
        passwordHash: await argon2.hash(password) } });
    await prisma.usuarioRol.upsert({ where: { usuarioId_rolId: { usuarioId: admin.id, rolId: role.id } },
      update: {}, create: { usuarioId: admin.id, rolId: role.id } });
    let client = await prisma.cliente.findFirst({ where: { nombre: "Cliente de demostración" } });
    if (!client) client = await prisma.cliente.create({ data: { nombre: "Cliente de demostración" } });
    let project = await prisma.proyecto.findFirst({ where: { nombre: "Proyecto de demostración", clienteId: client.id } });
    if (!project) {
      // El responsable se establece una vez creada la membresía; todo en una sola transacción.
      project = await prisma.$transaction(async tx => {
        const p = await tx.proyecto.create({ data: { clienteId: client!.id, creadoPorId: admin.id,
          nombre: "Proyecto de demostración", estado: "DRAFT" } });
        await tx.proyectoMiembro.create({ data: { proyectoId: p.id, usuarioId: admin.id } });
        return await tx.proyecto.update({ where: { id: p.id }, data: { responsableId: admin.id, estado: "ACTIVE" } });
      });
    }
    const sample = await prisma.tarea.findFirst({ where: { proyectoId: project.id, titulo: "Primer flujo compartido" } });
    if (!sample) await prisma.tarea.create({ data: { proyectoId: project.id, creadoPorId: admin.id,
      responsableId: admin.id, titulo: "Primer flujo compartido",
      descripcion: "La web y Android consultarán la misma información mediante la API.",
      estado: "IN_PROGRESS", prioridad: "HIGH", avancePorcentaje: 35 } });
    console.log("Seed terminado. Inicia sesión con la cuenta definida en .env");
  } finally { await prisma.$disconnect(); }
}
main().catch(err => { console.error(err); process.exit(1); });
