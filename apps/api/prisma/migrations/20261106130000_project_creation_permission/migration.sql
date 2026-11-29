-- Permiso adicional aprobado por RN-01. Es aditivo y conserva los usuarios existentes.
ALTER TABLE "usuario"
ADD COLUMN "puede_crear_proyectos" BOOLEAN NOT NULL DEFAULT false;

