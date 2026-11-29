-- CreateTable
CREATE TABLE "notificacion_cliente" (
    "id" UUID NOT NULL,
    "destinatario_cuenta_id" UUID NOT NULL,
    "tipo" VARCHAR(40) NOT NULL,
    "titulo" VARCHAR(160) NOT NULL,
    "mensaje" TEXT NOT NULL,
    "proyecto_id" UUID,
    "solicitud_id" UUID,
    "reunion_id" UUID,
    "entregable_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leida_en" TIMESTAMPTZ(6),

    CONSTRAINT "notificacion_cliente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notificacion_cliente_destinatario_cuenta_id_leida_en_created_at_idx"
ON "notificacion_cliente"("destinatario_cuenta_id", "leida_en", "created_at");

-- CreateIndex
CREATE INDEX "notificacion_cliente_proyecto_id_created_at_idx"
ON "notificacion_cliente"("proyecto_id", "created_at");

-- AddForeignKey
ALTER TABLE "notificacion_cliente" ADD CONSTRAINT "notificacion_cliente_destinatario_cuenta_id_fkey"
FOREIGN KEY ("destinatario_cuenta_id") REFERENCES "cuenta_cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion_cliente" ADD CONSTRAINT "notificacion_cliente_proyecto_id_fkey"
FOREIGN KEY ("proyecto_id") REFERENCES "proyecto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion_cliente" ADD CONSTRAINT "notificacion_cliente_solicitud_id_fkey"
FOREIGN KEY ("solicitud_id") REFERENCES "solicitud"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion_cliente" ADD CONSTRAINT "notificacion_cliente_reunion_id_fkey"
FOREIGN KEY ("reunion_id") REFERENCES "reunion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion_cliente" ADD CONSTRAINT "notificacion_cliente_entregable_id_fkey"
FOREIGN KEY ("entregable_id") REFERENCES "entregable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
