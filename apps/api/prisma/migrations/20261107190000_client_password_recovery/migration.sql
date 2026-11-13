ALTER TABLE "cuenta_cliente" ADD COLUMN "session_version" INTEGER NOT NULL DEFAULT 0;
CREATE TABLE "recuperacion_password_cliente" (
  "id" UUID NOT NULL,
  "cuenta_id" UUID NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "used_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "recuperacion_password_cliente_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "recuperacion_password_cliente_token_hash_key" ON "recuperacion_password_cliente"("token_hash");
CREATE INDEX "recuperacion_password_cliente_cuenta_id_created_at_idx" ON "recuperacion_password_cliente"("cuenta_id", "created_at");
ALTER TABLE "recuperacion_password_cliente" ADD CONSTRAINT "recuperacion_password_cliente_cuenta_id_fkey" FOREIGN KEY ("cuenta_id") REFERENCES "cuenta_cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
