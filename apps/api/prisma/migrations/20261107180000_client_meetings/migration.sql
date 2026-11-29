-- Flujo de reuniones cliente-interno, sin alterar eventos existentes.
CREATE TABLE "reunion" (
  "id" UUID NOT NULL,
  "proyecto_id" UUID NOT NULL,
  "propuesta_por_id" UUID NOT NULL,
  "respondida_por_id" UUID,
  "aceptada_por_id" UUID,
  "titulo" VARCHAR(160) NOT NULL,
  "descripcion" TEXT,
  "inicio_propuesto" TIMESTAMPTZ(6) NOT NULL,
  "fin_propuesto" TIMESTAMPTZ(6) NOT NULL,
  "inicio_alternativo" TIMESTAMPTZ(6),
  "fin_alternativo" TIMESTAMPTZ(6),
  "estado" VARCHAR(30) NOT NULL DEFAULT 'PROPOSED',
  "enlace_virtual" TEXT,
  "motivo_rechazo" VARCHAR(500),
  "respondida_en" TIMESTAMPTZ(6),
  "confirmada_en" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "reunion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "reunion_orden_fechas" CHECK ("fin_propuesto" > "inicio_propuesto"),
  CONSTRAINT "reunion_alternativa_fechas" CHECK ("inicio_alternativo" IS NULL AND "fin_alternativo" IS NULL OR "inicio_alternativo" IS NOT NULL AND "fin_alternativo" > "inicio_alternativo"),
  CONSTRAINT "reunion_estado_valido" CHECK ("estado" IN ('PROPOSED','CONFIRMED','REJECTED','COUNTERPROPOSED'))
);
CREATE INDEX "reunion_proyecto_id_inicio_propuesto_idx" ON "reunion"("proyecto_id", "inicio_propuesto");
CREATE INDEX "reunion_estado_inicio_propuesto_idx" ON "reunion"("estado", "inicio_propuesto");
ALTER TABLE "reunion" ADD CONSTRAINT "reunion_proyecto_id_fkey" FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "reunion" ADD CONSTRAINT "reunion_propuesta_por_id_fkey" FOREIGN KEY ("propuesta_por_id") REFERENCES "cuenta_cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "reunion" ADD CONSTRAINT "reunion_respondida_por_id_fkey" FOREIGN KEY ("respondida_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "reunion" ADD CONSTRAINT "reunion_aceptada_por_id_fkey" FOREIGN KEY ("aceptada_por_id") REFERENCES "cuenta_cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
