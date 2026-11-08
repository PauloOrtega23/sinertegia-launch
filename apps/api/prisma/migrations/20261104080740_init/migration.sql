-- CreateEnum
CREATE TYPE "RolCodigo" AS ENUM ('ADMIN', 'INTEGRANTE');

-- CreateEnum
CREATE TYPE "ProyectoEstado" AS ENUM ('DRAFT', 'PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TareaEstado" AS ENUM ('PENDING', 'IN_PROGRESS', 'BLOCKED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "Prioridad" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "SolicitudEstado" AS ENUM ('OPEN', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ArchivoEstado" AS ENUM ('PENDING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "RevisionEstado" AS ENUM ('SUBMITTED', 'CHANGES_REQUESTED', 'APPROVED');

-- CreateEnum
CREATE TYPE "AsistenciaEstado" AS ENUM ('PENDING', 'CONFIRMED', 'DECLINED');

-- CreateEnum
CREATE TYPE "AcuerdoEstado" AS ENUM ('OPEN', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "IncidenciaEstado" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateTable
CREATE TABLE "cliente" (
    "id" UUID NOT NULL,
    "nombre" VARCHAR(160) NOT NULL,
    "correo_contacto" VARCHAR(160),
    "telefono" VARCHAR(25),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuario" (
    "id" UUID NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "correo" VARCHAR(160) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rol" (
    "id" UUID NOT NULL,
    "codigo" "RolCodigo" NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,

    CONSTRAINT "rol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuario_rol" (
    "usuario_id" UUID NOT NULL,
    "rol_id" UUID NOT NULL,

    CONSTRAINT "usuario_rol_pkey" PRIMARY KEY ("usuario_id","rol_id")
);

-- CreateTable
CREATE TABLE "sesion" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "last_used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proyecto" (
    "id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "responsable_id" UUID,
    "creado_por_id" UUID NOT NULL,
    "nombre" VARCHAR(160) NOT NULL,
    "descripcion" TEXT,
    "estado" "ProyectoEstado" NOT NULL DEFAULT 'DRAFT',
    "fecha_inicio" DATE,
    "fecha_fin_estimada" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "archived_at" TIMESTAMPTZ(6),

    CONSTRAINT "proyecto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proyecto_miembro" (
    "proyecto_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "joined_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMPTZ(6),

    CONSTRAINT "proyecto_miembro_pkey" PRIMARY KEY ("proyecto_id","usuario_id")
);

-- CreateTable
CREATE TABLE "solicitud" (
    "id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "registrado_por_id" UUID NOT NULL,
    "titulo" VARCHAR(160) NOT NULL,
    "descripcion" TEXT NOT NULL,
    "estado" "SolicitudEstado" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "resolved_at" TIMESTAMPTZ(6),

    CONSTRAINT "solicitud_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tarea" (
    "id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "responsable_id" UUID,
    "creado_por_id" UUID NOT NULL,
    "titulo" VARCHAR(160) NOT NULL,
    "descripcion" TEXT,
    "prioridad" "Prioridad" NOT NULL DEFAULT 'MEDIUM',
    "estado" "TareaEstado" NOT NULL DEFAULT 'PENDING',
    "avance_porcentaje" SMALLINT NOT NULL DEFAULT 0,
    "fecha_limite" DATE,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tarea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comentario" (
    "id" UUID NOT NULL,
    "tarea_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "contenido" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "comentario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "archivo" (
    "id" UUID NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "bucket" VARCHAR(100) NOT NULL,
    "storage_key" TEXT NOT NULL,
    "nombre_original" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(120) NOT NULL,
    "tamano_bytes" BIGINT NOT NULL,
    "estado" "ArchivoEstado" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "archivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidencia" (
    "id" UUID NOT NULL,
    "tarea_id" UUID NOT NULL,
    "archivo_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "descripcion" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entregable" (
    "id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "tarea_id" UUID,
    "creado_por_id" UUID NOT NULL,
    "nombre" VARCHAR(160) NOT NULL,
    "descripcion" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entregable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entregable_version" (
    "id" UUID NOT NULL,
    "entregable_id" UUID NOT NULL,
    "numero_version" INTEGER NOT NULL,
    "archivo_id" UUID NOT NULL,
    "enviado_por_id" UUID NOT NULL,
    "estado_revision" "RevisionEstado" NOT NULL DEFAULT 'SUBMITTED',
    "revisado_por_id" UUID,
    "observaciones_revision" TEXT,
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMPTZ(6),

    CONSTRAINT "entregable_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evento" (
    "id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "organizador_id" UUID NOT NULL,
    "tipo" VARCHAR(30) NOT NULL,
    "titulo" VARCHAR(160) NOT NULL,
    "descripcion" TEXT,
    "inicia_en" TIMESTAMPTZ(6) NOT NULL,
    "termina_en" TIMESTAMPTZ(6) NOT NULL,
    "enlace" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evento_asistente" (
    "evento_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "confirmacion" "AsistenciaEstado" NOT NULL DEFAULT 'PENDING',
    "responded_at" TIMESTAMPTZ(6),

    CONSTRAINT "evento_asistente_pkey" PRIMARY KEY ("evento_id","usuario_id")
);

-- CreateTable
CREATE TABLE "acuerdo" (
    "id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "evento_id" UUID,
    "responsable_id" UUID,
    "descripcion" TEXT NOT NULL,
    "estado" "AcuerdoEstado" NOT NULL DEFAULT 'OPEN',
    "fecha_compromiso" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "acuerdo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidencia" (
    "id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "tarea_id" UUID,
    "reportado_por_id" UUID NOT NULL,
    "asignado_a_id" UUID,
    "resumen" TEXT NOT NULL,
    "descripcion" TEXT,
    "severidad" "Prioridad" NOT NULL DEFAULT 'MEDIUM',
    "estado" "IncidenciaEstado" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(6),

    CONSTRAINT "incidencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacion" (
    "id" UUID NOT NULL,
    "destinatario_id" UUID NOT NULL,
    "actor_id" UUID,
    "tipo" VARCHAR(40) NOT NULL,
    "titulo" VARCHAR(160) NOT NULL,
    "mensaje" TEXT NOT NULL,
    "proyecto_id" UUID,
    "tarea_id" UUID,
    "evento_id" UUID,
    "solicitud_id" UUID,
    "entregable_id" UUID,
    "incidencia_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leida_en" TIMESTAMPTZ(6),

    CONSTRAINT "notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria_evento" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "accion" VARCHAR(80) NOT NULL,
    "entidad_tipo" VARCHAR(80) NOT NULL,
    "entidad_id" UUID NOT NULL,
    "datos_anteriores" JSONB,
    "datos_nuevos" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_evento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_correo_key" ON "usuario"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "rol_codigo_key" ON "rol"("codigo");

-- CreateIndex
CREATE INDEX "usuario_rol_rol_id_idx" ON "usuario_rol"("rol_id");

-- CreateIndex
CREATE UNIQUE INDEX "sesion_refresh_token_hash_key" ON "sesion"("refresh_token_hash");

-- CreateIndex
CREATE INDEX "sesion_usuario_id_revoked_at_idx" ON "sesion"("usuario_id", "revoked_at");

-- CreateIndex
CREATE INDEX "proyecto_cliente_id_estado_idx" ON "proyecto"("cliente_id", "estado");

-- CreateIndex
CREATE INDEX "proyecto_creado_por_id_idx" ON "proyecto"("creado_por_id");

-- CreateIndex
CREATE INDEX "proyecto_miembro_usuario_id_activo_idx" ON "proyecto_miembro"("usuario_id", "activo");

-- CreateIndex
CREATE INDEX "solicitud_proyecto_id_estado_idx" ON "solicitud"("proyecto_id", "estado");

-- CreateIndex
CREATE INDEX "tarea_proyecto_id_estado_idx" ON "tarea"("proyecto_id", "estado");

-- CreateIndex
CREATE INDEX "tarea_responsable_id_estado_fecha_limite_idx" ON "tarea"("responsable_id", "estado", "fecha_limite");

-- CreateIndex
CREATE INDEX "tarea_creado_por_id_idx" ON "tarea"("creado_por_id");

-- CreateIndex
CREATE INDEX "comentario_tarea_id_created_at_idx" ON "comentario"("tarea_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "archivo_bucket_storage_key_key" ON "archivo"("bucket", "storage_key");

-- CreateIndex
CREATE INDEX "evidencia_tarea_id_created_at_idx" ON "evidencia"("tarea_id", "created_at");

-- CreateIndex
CREATE INDEX "entregable_proyecto_id_idx" ON "entregable"("proyecto_id");

-- CreateIndex
CREATE INDEX "entregable_tarea_id_idx" ON "entregable"("tarea_id");

-- CreateIndex
CREATE INDEX "entregable_version_archivo_id_idx" ON "entregable_version"("archivo_id");

-- CreateIndex
CREATE UNIQUE INDEX "entregable_version_entregable_id_numero_version_key" ON "entregable_version"("entregable_id", "numero_version");

-- CreateIndex
CREATE INDEX "evento_proyecto_id_inicia_en_idx" ON "evento"("proyecto_id", "inicia_en");

-- CreateIndex
CREATE INDEX "evento_asistente_usuario_id_idx" ON "evento_asistente"("usuario_id");

-- CreateIndex
CREATE INDEX "acuerdo_proyecto_id_estado_idx" ON "acuerdo"("proyecto_id", "estado");

-- CreateIndex
CREATE INDEX "incidencia_proyecto_id_estado_idx" ON "incidencia"("proyecto_id", "estado");

-- CreateIndex
CREATE INDEX "notificacion_destinatario_id_leida_en_created_at_idx" ON "notificacion"("destinatario_id", "leida_en", "created_at");

-- CreateIndex
CREATE INDEX "auditoria_evento_entidad_tipo_entidad_id_created_at_idx" ON "auditoria_evento"("entidad_tipo", "entidad_id", "created_at");

-- AddForeignKey
ALTER TABLE "usuario_rol" ADD CONSTRAINT "usuario_rol_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_rol" ADD CONSTRAINT "usuario_rol_rol_id_fkey" FOREIGN KEY ("rol_id") REFERENCES "rol"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proyecto" ADD CONSTRAINT "proyecto_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proyecto" ADD CONSTRAINT "proyecto_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proyecto" ADD CONSTRAINT "proyecto_id_responsable_id_fkey" FOREIGN KEY ("id", "responsable_id") REFERENCES "proyecto_miembro"("proyecto_id", "usuario_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "proyecto_miembro" ADD CONSTRAINT "proyecto_miembro_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "proyecto_miembro" ADD CONSTRAINT "proyecto_miembro_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_registrado_por_id_fkey" FOREIGN KEY ("registrado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarea" ADD CONSTRAINT "tarea_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarea" ADD CONSTRAINT "tarea_proyecto_id_responsable_id_fkey" FOREIGN KEY ("proyecto_id", "responsable_id") REFERENCES "proyecto_miembro"("proyecto_id", "usuario_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "tarea" ADD CONSTRAINT "tarea_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comentario" ADD CONSTRAINT "comentario_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comentario" ADD CONSTRAINT "comentario_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidencia" ADD CONSTRAINT "evidencia_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidencia" ADD CONSTRAINT "evidencia_archivo_id_fkey" FOREIGN KEY ("archivo_id") REFERENCES "archivo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidencia" ADD CONSTRAINT "evidencia_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregable" ADD CONSTRAINT "entregable_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregable" ADD CONSTRAINT "entregable_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregable" ADD CONSTRAINT "entregable_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregable_version" ADD CONSTRAINT "entregable_version_entregable_id_fkey" FOREIGN KEY ("entregable_id") REFERENCES "entregable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregable_version" ADD CONSTRAINT "entregable_version_archivo_id_fkey" FOREIGN KEY ("archivo_id") REFERENCES "archivo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregable_version" ADD CONSTRAINT "entregable_version_enviado_por_id_fkey" FOREIGN KEY ("enviado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregable_version" ADD CONSTRAINT "entregable_version_revisado_por_id_fkey" FOREIGN KEY ("revisado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento" ADD CONSTRAINT "evento_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento" ADD CONSTRAINT "evento_organizador_id_fkey" FOREIGN KEY ("organizador_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento_asistente" ADD CONSTRAINT "evento_asistente_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "evento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evento_asistente" ADD CONSTRAINT "evento_asistente_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acuerdo" ADD CONSTRAINT "acuerdo_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acuerdo" ADD CONSTRAINT "acuerdo_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "evento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acuerdo" ADD CONSTRAINT "acuerdo_responsable_id_fkey" FOREIGN KEY ("responsable_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencia" ADD CONSTRAINT "incidencia_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencia" ADD CONSTRAINT "incidencia_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencia" ADD CONSTRAINT "incidencia_reportado_por_id_fkey" FOREIGN KEY ("reportado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencia" ADD CONSTRAINT "incidencia_asignado_a_id_fkey" FOREIGN KEY ("asignado_a_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_destinatario_id_fkey" FOREIGN KEY ("destinatario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "evento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_solicitud_id_fkey" FOREIGN KEY ("solicitud_id") REFERENCES "solicitud"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_entregable_id_fkey" FOREIGN KEY ("entregable_id") REFERENCES "entregable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_incidencia_id_fkey" FOREIGN KEY ("incidencia_id") REFERENCES "incidencia"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria_evento" ADD CONSTRAINT "auditoria_evento_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
