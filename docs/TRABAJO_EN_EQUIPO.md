# Guía rápida para trabajar en simultáneo

## Un solo contrato
- Toda ruta expuesta deberá quedar en `contracts/openapi.yaml` antes de consumirla.
- Los cambios que rompen respuestas requieren acuerdo de Paulo, Jedidah y Eliezer.
- Nombres JSON camelCase; tablas PostgreSQL snake_case; IDs UUID; fechas/hora ISO 8601 UTC.

## GitHub
- `main` protegida con revisión y tests.
- Ramas `feat/web-*`, `feat/api-*`, `feat/android-*`.
- Cambios en `contracts/` o `docs/DECISIONES.md` deben revisarse por los tres.
- Nadie sube `.env` ni credenciales. No dar accesos de Railway por chat.

## Integración
- Primero health + auth + listados desde web.
- Después login Android + listado de tareas; finalmente operaciones CRUD/archivos/revisiones.
- Probar permisos: admin global, responsable por proyecto, integrante de proyecto, externo al proyecto.
- Una funcionalidad solo se considera terminada cuando pasa API + UI + comprobación en PostgreSQL.

## Plan de primeros 4 días
- D1: crear repo, ejecutar health, revisión de las 20 tablas y del contrato.
- D2: migración inicial en DB local; seed y login web real.
- D3: login/listado Android; CRUD de proyectos y tareas en rama API.
- D4: integrar primer flujo CRUD real, tests, actualizar contrato.
