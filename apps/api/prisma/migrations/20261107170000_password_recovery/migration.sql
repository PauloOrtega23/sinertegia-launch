CREATE TABLE "recuperacion_password" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "usuario_id" UUID NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "used_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "recuperacion_password_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recuperacion_password_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "recuperacion_password_token_hash_key" ON "recuperacion_password"("token_hash");
CREATE INDEX "recuperacion_password_usuario_id_created_at_idx" ON "recuperacion_password"("usuario_id", "created_at");
