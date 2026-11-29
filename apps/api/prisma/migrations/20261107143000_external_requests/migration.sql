-- Solicitudes externas: transición aditiva desde el modelo interno inicial.
ALTER TABLE "solicitud" ALTER COLUMN "registrado_por_id" DROP NOT NULL;
ALTER TABLE "solicitud" ALTER COLUMN "estado" SET DEFAULT 'PENDING';
ALTER TABLE "solicitud" ADD COLUMN "cuenta_cliente_id" UUID;
ALTER TABLE "solicitud" ADD COLUMN "asignado_a_id" UUID;
ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_autor_unico_check" CHECK (
  (("registrado_por_id" IS NOT NULL)::integer + ("cuenta_cliente_id" IS NOT NULL)::integer) = 1
);

CREATE TABLE "solicitud_comentario" (
  "id" UUID NOT NULL,
  "solicitud_id" UUID NOT NULL,
  "autor_usuario_id" UUID,
  "autor_cuenta_id" UUID,
  "contenido" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "solicitud_comentario_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "solicitud_comentario_autor_unico_check" CHECK (
    (("autor_usuario_id" IS NOT NULL)::integer + ("autor_cuenta_id" IS NOT NULL)::integer) = 1
  )
);

CREATE INDEX "solicitud_cuenta_cliente_id_estado_idx" ON "solicitud"("cuenta_cliente_id", "estado");
CREATE INDEX "solicitud_asignado_a_id_estado_idx" ON "solicitud"("asignado_a_id", "estado");
CREATE INDEX "solicitud_comentario_solicitud_id_created_at_idx" ON "solicitud_comentario"("solicitud_id", "created_at");

ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_cuenta_cliente_id_fkey" FOREIGN KEY ("cuenta_cliente_id") REFERENCES "cuenta_cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_asignado_a_id_fkey" FOREIGN KEY ("asignado_a_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "solicitud_comentario" ADD CONSTRAINT "solicitud_comentario_solicitud_id_fkey" FOREIGN KEY ("solicitud_id") REFERENCES "solicitud"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "solicitud_comentario" ADD CONSTRAINT "solicitud_comentario_autor_usuario_id_fkey" FOREIGN KEY ("autor_usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "solicitud_comentario" ADD CONSTRAINT "solicitud_comentario_autor_cuenta_id_fkey" FOREIGN KEY ("autor_cuenta_id") REFERENCES "cuenta_cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
