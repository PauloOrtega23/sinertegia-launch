# Restricciones de PostgreSQL aún por formalizar

El esquema Prisma contiene claves primarias, foráneas, relaciones compuestas e índices. Las siguientes restricciones de negocio **NO están todas representadas en schema.prisma** y deberán incorporarse en migraciones SQL revisadas por Jedidah cuando se aprueben:

- `tarea.avance_porcentaje BETWEEN 0 AND 100` (CHECK SQL).
- `evento.termina_en > evento.inicia_en` (CHECK SQL).
- Los estados de tareas coherentes con avance (p. ej. COMPLETED = 100), sujeto a aprobación.
- Un proyecto no puede quedar activo sin responsable principal ni vincular un miembro inactivo.
- Un proyecto no puede asociarse a una tarea o entregable de otro proyecto mediante relaciones cruzadas.
- Los archivos vinculados a evidencia o versión deben estar `READY` antes de publicarse.
- Reglas de referencias de notificaciones (cero o un recurso de destino) según decisión final.
- `correo` se guarda en minúsculas y se valida antes de insertar; definir si se requiere un índice `lower(correo)` adicional.

Los checks SQL pueden agregarse editando la migración generada **antes de aplicarla** en una base compartida. Las reglas que dependen de varias tablas o de permisos se implementarán con transacciones en NestJS y, cuando corresponda, restricciones adicionales en PostgreSQL.
