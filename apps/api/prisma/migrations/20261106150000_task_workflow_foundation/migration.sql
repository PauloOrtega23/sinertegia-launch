-- Estados aprobados. BLOCKED se conserva como valor legado del enum para no
-- reescribir datos existentes; la API nueva no lo ofrece para nuevas transiciones.
ALTER TYPE "TareaEstado" ADD VALUE 'ASSIGNED';
ALTER TYPE "TareaEstado" ADD VALUE 'PAUSED';
ALTER TYPE "TareaEstado" ADD VALUE 'IN_REVIEW';

ALTER TABLE "tarea"
ADD COLUMN "fecha_fin_estimada" DATE,
ADD COLUMN "fecha_inicio" DATE,
ADD COLUMN "orden_kanban" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "parent_id" UUID;

CREATE TABLE "tarea_colaborador" (
    "tarea_id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tarea_colaborador_pkey" PRIMARY KEY ("tarea_id","usuario_id")
);

CREATE TABLE "checklist_tarea" (
    "id" UUID NOT NULL,
    "tarea_id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "propietario_id" UUID NOT NULL,
    "contenido" VARCHAR(500) NOT NULL,
    "completado" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "checklist_tarea_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tarea_dependencia" (
    "tarea_id" UUID NOT NULL,
    "depende_de_id" UUID NOT NULL,
    "proyecto_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tarea_dependencia_pkey" PRIMARY KEY ("tarea_id","depende_de_id"),
    CONSTRAINT "tarea_dependencia_distinta_check" CHECK ("tarea_id" <> "depende_de_id")
);

CREATE TABLE "tarea_historial" (
    "id" UUID NOT NULL,
    "tarea_id" UUID NOT NULL,
    "actor_id" UUID,
    "accion" VARCHAR(80) NOT NULL,
    "datos_anteriores" JSONB,
    "datos_nuevos" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tarea_historial_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "tarea_colaborador_proyecto_id_usuario_id_idx" ON "tarea_colaborador"("proyecto_id", "usuario_id");
CREATE INDEX "checklist_tarea_tarea_id_completado_idx" ON "checklist_tarea"("tarea_id", "completado");
CREATE INDEX "checklist_tarea_propietario_id_idx" ON "checklist_tarea"("propietario_id");
CREATE INDEX "tarea_dependencia_depende_de_id_idx" ON "tarea_dependencia"("depende_de_id");
CREATE INDEX "tarea_historial_tarea_id_created_at_idx" ON "tarea_historial"("tarea_id", "created_at");
CREATE INDEX "tarea_parent_id_idx" ON "tarea"("parent_id");
CREATE UNIQUE INDEX "tarea_id_proyecto_id_key" ON "tarea"("id", "proyecto_id");

ALTER TABLE "tarea" ADD CONSTRAINT "tarea_parent_id_proyecto_id_fkey" FOREIGN KEY ("parent_id", "proyecto_id") REFERENCES "tarea"("id", "proyecto_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "tarea_colaborador" ADD CONSTRAINT "tarea_colaborador_tarea_id_proyecto_id_fkey" FOREIGN KEY ("tarea_id", "proyecto_id") REFERENCES "tarea"("id", "proyecto_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "tarea_colaborador" ADD CONSTRAINT "tarea_colaborador_proyecto_id_usuario_id_fkey" FOREIGN KEY ("proyecto_id", "usuario_id") REFERENCES "proyecto_miembro"("proyecto_id", "usuario_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "tarea_colaborador" ADD CONSTRAINT "tarea_colaborador_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "checklist_tarea" ADD CONSTRAINT "checklist_tarea_tarea_id_proyecto_id_fkey" FOREIGN KEY ("tarea_id", "proyecto_id") REFERENCES "tarea"("id", "proyecto_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "checklist_tarea" ADD CONSTRAINT "checklist_tarea_proyecto_id_propietario_id_fkey" FOREIGN KEY ("proyecto_id", "propietario_id") REFERENCES "proyecto_miembro"("proyecto_id", "usuario_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "checklist_tarea" ADD CONSTRAINT "checklist_tarea_propietario_id_fkey" FOREIGN KEY ("propietario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tarea_dependencia" ADD CONSTRAINT "tarea_dependencia_tarea_id_proyecto_id_fkey" FOREIGN KEY ("tarea_id", "proyecto_id") REFERENCES "tarea"("id", "proyecto_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "tarea_dependencia" ADD CONSTRAINT "tarea_dependencia_depende_de_id_proyecto_id_fkey" FOREIGN KEY ("depende_de_id", "proyecto_id") REFERENCES "tarea"("id", "proyecto_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "tarea_historial" ADD CONSTRAINT "tarea_historial_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tarea_historial" ADD CONSTRAINT "tarea_historial_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

