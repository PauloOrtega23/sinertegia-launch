-- Persistencia aditiva para chat interno y la instantánea de participantes al
-- completar tareas principales. No modifica ni elimina datos existentes.
CREATE TYPE "ChatTipo" AS ENUM ('GENERAL', 'TASK');
CREATE TYPE "ProductividadRol" AS ENUM ('RESPONSABLE', 'COLABORADOR');

CREATE TABLE "conversacion_chat" (
    "id" UUID NOT NULL,
    "clave" VARCHAR(80) NOT NULL,
    "tipo" "ChatTipo" NOT NULL,
    "tarea_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "conversacion_chat_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "mensaje_chat" (
    "id" UUID NOT NULL,
    "conversacion_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "contenido" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "mensaje_chat_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lectura_chat" (
    "conversacion_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "last_read_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lectura_chat_pkey" PRIMARY KEY ("conversacion_id", "usuario_id")
);

CREATE TABLE "contribucion_productividad" (
    "id" UUID NOT NULL,
    "tarea_id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "rol" "ProductividadRol" NOT NULL,
    "completed_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "contribucion_productividad_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "conversacion_chat_clave_key" ON "conversacion_chat"("clave");
CREATE UNIQUE INDEX "conversacion_chat_tarea_id_key" ON "conversacion_chat"("tarea_id");
CREATE INDEX "conversacion_chat_tipo_idx" ON "conversacion_chat"("tipo");
CREATE INDEX "mensaje_chat_conversacion_id_created_at_idx" ON "mensaje_chat"("conversacion_id", "created_at");
CREATE INDEX "mensaje_chat_autor_id_idx" ON "mensaje_chat"("autor_id");
CREATE INDEX "lectura_chat_usuario_id_last_read_at_idx" ON "lectura_chat"("usuario_id", "last_read_at");
CREATE UNIQUE INDEX "contribucion_productividad_tarea_id_usuario_id_key" ON "contribucion_productividad"("tarea_id", "usuario_id");
CREATE INDEX "contribucion_productividad_proyecto_id_completed_at_idx" ON "contribucion_productividad"("proyecto_id", "completed_at");
CREATE INDEX "contribucion_productividad_usuario_id_completed_at_idx" ON "contribucion_productividad"("usuario_id", "completed_at");

ALTER TABLE "conversacion_chat" ADD CONSTRAINT "conversacion_chat_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "mensaje_chat" ADD CONSTRAINT "mensaje_chat_conversacion_id_fkey" FOREIGN KEY ("conversacion_id") REFERENCES "conversacion_chat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "mensaje_chat" ADD CONSTRAINT "mensaje_chat_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lectura_chat" ADD CONSTRAINT "lectura_chat_conversacion_id_fkey" FOREIGN KEY ("conversacion_id") REFERENCES "conversacion_chat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lectura_chat" ADD CONSTRAINT "lectura_chat_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contribucion_productividad" ADD CONSTRAINT "contribucion_productividad_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contribucion_productividad" ADD CONSTRAINT "contribucion_productividad_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contribucion_productividad" ADD CONSTRAINT "contribucion_productividad_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
