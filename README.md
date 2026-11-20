# Sinertegia Launch — Plataforma académica

Monorepositorio de **web interna Next.js**, **API NestJS/Prisma/PostgreSQL** y estructura de integración Android para cuentas cliente. El proyecto se mantiene como trabajo escolar; no se representa ninguna relación comercial con la empresa de referencia.

**Importante:** este paquete es una **entrega de código para revisión y pruebas**, no una certificación de sistema terminado o preparado para producción. Algunas reglas del proyecto siguen pendientes de aprobación.

## Empieza aquí

- **[Guía para probar en Windows](docs/desarrollo-integral/GUIA_PRUEBAS_WINDOWS.md)**: instalación, tests y ejecución de API + web con PostgreSQL aislado.
- **[Detalle de esta entrega](docs/desarrollo-integral/ENTREGA_CHATGPT_INTEGRACION_2026-11-07.md)**: cambios, migraciones, verificaciones reales y limitaciones.
- **[Estado de los 18 módulos](docs/desarrollo-integral/ESTADO_DESARROLLO.md)**: inventario de avance, decisiones pendientes y evidencias anteriores.
- **[Especificación maestra](docs/especificaciones/01_Especificacion_Maestra_Sinertegia_Launch.md)** y **[requisitos web](docs/especificaciones/03_Requerimientos_Paulo_Web.md)**.
- **[Contrato API](contracts/openapi.yaml)**.

## Arquitectura

- `apps/web`: aplicación administrativa para usuarios internos `ADMIN` e `INTEGRANTE`.
- `apps/api`: API compartida con autorización, persistencia, chat y recursos cliente autorizados.
- `apps/api/prisma`: esquema y migraciones PostgreSQL.
- `apps/android`: material de integración del compañero responsable de Android; **no se modifica en esta entrega**.
- `docs`: especificaciones, bitácoras, referencias de Premium v2 y guías.
- `scripts/Test-Clients-HttpIntegration.ps1`: pruebas de integración contra base **exclusiva** `sinertegia_test` (`localhost:56532`) y API en `4010`.

## Requisitos

Node.js 24 LTS recomendado, npm y Docker Desktop para PostgreSQL aislado. Cada aplicación usa su propio `package.json` y `package-lock.json`. Necesitarás `npm ci` en `apps/api` y `apps/web`.

**Seguridad:** no compartas `.env`, `.env.docker`, JWT, credenciales ni datos reales. No apliques migraciones nuevas a la base habitual sin respaldo y revisión.

## Estado

La web y API tienen avances en autenticación, clientes, proyectos, tareas, Kanban, Gantt parcial, chat, productividad, solicitudes externas, notificaciones, agenda, reportes, usuarios, reuniones y entregables. **No están completos los 18 módulos**: inventario/abastecimiento y reglas de Gantt/progreso siguen pendientes. Los últimos cambios de este ZIP requieren compilación y pruebas HTTP en Windows antes de aceptarse.
