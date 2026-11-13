-- La publicación al cliente es opt-in, nunca automática al subir una versión.
ALTER TABLE "entregable_version" ADD COLUMN "visible_cliente" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "respuesta_entregable" (
  "id" UUID NOT NULL,
  "version_id" UUID NOT NULL,
  "cuenta_cliente_id" UUID NOT NULL,
  "decision" VARCHAR(30) NOT NULL,
  "comentario" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "respuesta_entregable_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "respuesta_entregable_decision_check" CHECK ("decision" IN ('APPROVE', 'CHANGES_REQUESTED'))
);
CREATE INDEX "respuesta_entregable_version_id_created_at_idx" ON "respuesta_entregable"("version_id", "created_at");
CREATE INDEX "respuesta_entregable_cuenta_cliente_id_created_at_idx" ON "respuesta_entregable"("cuenta_cliente_id", "created_at");
ALTER TABLE "respuesta_entregable" ADD CONSTRAINT "respuesta_entregable_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "entregable_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "respuesta_entregable" ADD CONSTRAINT "respuesta_entregable_cuenta_cliente_id_fkey" FOREIGN KEY ("cuenta_cliente_id") REFERENCES "cuenta_cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
