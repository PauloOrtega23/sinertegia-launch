-- Extiende Clientes sin modificar ni eliminar registros existentes.
CREATE TABLE "contacto_cliente" (
    "id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "nombre" VARCHAR(160) NOT NULL,
    "correo" VARCHAR(160) NOT NULL,
    "telefono" VARCHAR(25),
    "cargo" VARCHAR(120),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "contacto_cliente_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "observacion_cliente" (
    "id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "contenido" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "observacion_cliente_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "archivo_cliente" (
    "id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "archivo_id" UUID NOT NULL,
    "descripcion" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "archivo_cliente_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cuenta_cliente" (
    "id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "contacto_id" UUID NOT NULL,
    "password_hash" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "activated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cuenta_cliente_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "invitacion_cliente" (
    "id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "contacto_id" UUID NOT NULL,
    "creado_por_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "codigo_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "invitacion_cliente_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "contacto_cliente_cliente_id_correo_key" ON "contacto_cliente"("cliente_id", "correo");
CREATE INDEX "contacto_cliente_cliente_id_activo_idx" ON "contacto_cliente"("cliente_id", "activo");
CREATE INDEX "observacion_cliente_cliente_id_created_at_idx" ON "observacion_cliente"("cliente_id", "created_at");
CREATE UNIQUE INDEX "archivo_cliente_cliente_id_archivo_id_key" ON "archivo_cliente"("cliente_id", "archivo_id");
CREATE INDEX "archivo_cliente_cliente_id_created_at_idx" ON "archivo_cliente"("cliente_id", "created_at");
CREATE UNIQUE INDEX "cuenta_cliente_contacto_id_key" ON "cuenta_cliente"("contacto_id");
CREATE INDEX "cuenta_cliente_cliente_id_activo_idx" ON "cuenta_cliente"("cliente_id", "activo");
CREATE UNIQUE INDEX "invitacion_cliente_token_hash_key" ON "invitacion_cliente"("token_hash");
CREATE INDEX "invitacion_cliente_cliente_id_created_at_idx" ON "invitacion_cliente"("cliente_id", "created_at");
CREATE INDEX "invitacion_cliente_contacto_id_expires_at_idx" ON "invitacion_cliente"("contacto_id", "expires_at");

ALTER TABLE "contacto_cliente" ADD CONSTRAINT "contacto_cliente_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "observacion_cliente" ADD CONSTRAINT "observacion_cliente_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "observacion_cliente" ADD CONSTRAINT "observacion_cliente_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "archivo_cliente" ADD CONSTRAINT "archivo_cliente_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "archivo_cliente" ADD CONSTRAINT "archivo_cliente_archivo_id_fkey" FOREIGN KEY ("archivo_id") REFERENCES "archivo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cuenta_cliente" ADD CONSTRAINT "cuenta_cliente_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cuenta_cliente" ADD CONSTRAINT "cuenta_cliente_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contacto_cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitacion_cliente" ADD CONSTRAINT "invitacion_cliente_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitacion_cliente" ADD CONSTRAINT "invitacion_cliente_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contacto_cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitacion_cliente" ADD CONSTRAINT "invitacion_cliente_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
