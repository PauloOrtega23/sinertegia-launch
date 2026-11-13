ALTER TABLE "mensaje_chat" ADD COLUMN "client_message_id" UUID;

CREATE UNIQUE INDEX "mensaje_chat_conversacion_id_autor_id_client_message_id_key"
ON "mensaje_chat"("conversacion_id", "autor_id", "client_message_id");
