# Registro de decisiones — Sinertegia Launch

## Confirmadas
- Los clientes no inician sesión; son registros administrativos.
- Web y Android usan una sola API REST y una sola base PostgreSQL central.
- Cada tarea tiene **máximo un responsable**, debe ser miembro del mismo proyecto.
- Cada proyecto tiene **un único responsable principal**.
- Paulo desarrolla web, Jedidah API y datos, Eliezer Android.
- Web en Vercel, NestJS y PostgreSQL en Railway (infraestructura acordada, aún no desplegada).
- GitHub como control de código; se propone monorepo.

## Propuestas NO aprobadas todavía
- Detalles exactos de la matriz de permisos, transición de estados y baja de miembros.
- Entidad `sesion` y mecanismo refresh; se modela, pero no está implementado.
- Cuantía y tipos de archivos de evidencia, revisiones y reglas de conservación.
- Un rol global `ADMIN` o `INTEGRANTE`; membresía y responsabilidad se revisan por proyecto.

## Decisiones de integridad adoptadas como diseño
- `Proyecto.responsableId` es la única fuente de verdad del responsable principal, no se duplica en `ProyectoMiembro.perfil`.
- `Proyecto.responsableId` es nullable **solo para crear el proyecto dentro de una transacción**. La API nunca debe publicar un proyecto listo sin responsable.
- `Tarea.responsableId` es nullable; pareja (proyectoId, responsableId) referencia miembro del proyecto.
- Las relaciones históricas se mantienen; no borrar en cascada tareas, entregables o evidencias.
- Todas las operaciones sensibles se autorizan en la API.

## Importantísimo
El archivo schema.prisma es el **primer borrador implementable**, sujeto a validación y ajustes de normas de negocio. No desplegarlo a la base de demostración sin revisión.
