-- Los estados históricos se conservan para compatibilidad con datos y
-- consumidores existentes. Los cuatro estados aprobados se añaden sin renombrar.
ALTER TYPE "SolicitudEstado" ADD VALUE 'PENDING';
ALTER TYPE "SolicitudEstado" ADD VALUE 'IN_PROGRESS';
ALTER TYPE "SolicitudEstado" ADD VALUE 'ATTENDED';
ALTER TYPE "SolicitudEstado" ADD VALUE 'CANCELLED';
