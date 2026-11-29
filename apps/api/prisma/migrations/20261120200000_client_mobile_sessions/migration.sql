-- Sesiones renovables para cuentas cliente. Cambio aditivo y no destructivo.
CREATE TABLE "sesion_cliente" (
    "id" UUID NOT NULL,
    "cuenta_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "session_version" INTEGER NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "rotated_at" TIMESTAMPTZ(6),
    "last_used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesion_cliente_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "sesion_cliente_cuenta_id_revoked_at_idx"
    ON "sesion_cliente"("cuenta_id", "revoked_at");

CREATE INDEX "sesion_cliente_family_id_revoked_at_idx"
    ON "sesion_cliente"("family_id", "revoked_at");

ALTER TABLE "sesion_cliente"
    ADD CONSTRAINT "sesion_cliente_cuenta_id_fkey"
    FOREIGN KEY ("cuenta_id") REFERENCES "cuenta_cliente"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
