# Sinertegia Launch — arranque técnico (propuesta v0.1)

**Proyecto académico.** Web: Paulo. API y PostgreSQL: Jedidah. Android: Eliezer. Clientes sin acceso; un responsable principal por proyecto y uno máximo por tarea.

## Qué incluye de verdad
- **API NestJS:** `GET /api/v1/health`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `GET /api/v1/projects`, `GET /api/v1/tasks/mine`. Estas rutas requieren PostgreSQL y la migración inicial, salvo health.
- **Web Next.js:** login de usuarios internos, dashboard que consulta proyectos y tareas reales de la API, cierre de sesión local del navegador.
- **Prisma:** diseño de 20 tablas y enums. Es una **propuesta que debe revisarse** antes de la migración compartida; no sustituye los acuerdos funcionales pendientes.
- **Android:** guía de creación con Android Studio, contrato y modelos Kotlin de lectura para arrancar en paralelo. **No incluye APK ni un proyecto Android compilable**: se recomienda generarlo con el asistente de Android Studio en la versión instalada.
- **OpenAPI:** especificación del primer incremento realmente implementado.

**Aún NO implementado:** refresh de sesiones, CRUD de clientes/proyectos/tareas, archivos, entregables, agenda, notificaciones, auditoría, reportes, autorización avanzada por proyecto y flujo completo de estados. Están modelados en datos para las siguientes iteraciones. La autenticación inicial usa access token de 15 minutos; el cierre de sesión solo borra la cookie de la web, no revoca un token que haya sido copiado. No está listo para producción.

## Requisitos
- Node.js **24.15+** (fuera del paquete; instalar localmente), npm.
- PostgreSQL 17 local o una instancia de desarrollo aislada Railway.
- Opcional: Docker Desktop para `docker compose up -d db`.
- Android Studio para que Eliezer genere el proyecto Compose.

## Primer arranque (2 terminales)
1. **Base local**: `docker compose up -d db` (si no se tiene Docker, crear PostgreSQL local y ajustar DATABASE_URL).
2. `cd apps/api` → `cp .env.example .env` (Windows PowerShell: `Copy-Item .env.example .env`). Editar `JWT_SECRET` y `SEED_ADMIN_PASSWORD` en .env.
3. `npm install` → `npx prisma validate` → `npx prisma migrate dev --name init` → `npx prisma generate` → `npm run seed` → `npm run start:dev`.
4. Nueva terminal: `cd apps/web` → `cp .env.example .env.local` (PowerShell `Copy-Item .env.example .env.local`) → `npm install` → `npm run dev`.
5. Abrir `http://localhost:3000`. Iniciar con `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD` del archivo `apps/api/.env`.
6. API salud: `http://localhost:4000/api/v1/health`. Swagger: `http://localhost:4000/docs`.

Si el puerto 5432 está ocupado o Railway está configurado, actualizar DATABASE_URL. **Nunca ejecutar `migrate dev` en producción ni subir archivos .env**.

## Monorepositorio sin workspaces al inicio
Cada subaplicación tiene su `package.json`, dependencias y comandos. Es intencional para reducir acoplamiento con Android/Gradle.

## Entrega y validación
1. Web muestra login y obtiene sesión.
2. Dashboard muestra proyecto y tarea seed (ambos desde PostgreSQL vía NestJS).
3. Token inválido o usuario desactivado → API 401.
4. La app Android posteriormente debe usar la misma ruta `/auth/login` y `/tasks/mine` con Bearer, sin acceder a PostgreSQL.

## Próximas tareas inmediatas
- Jedidah: revisar estructura relacional, validar Prisma, confirmar permisos, implementar sesiones revocables y CRUD.
- Paulo: transformar dashboard base en layout modular, crear clientes/proyectos/tareas consumiendo contratos acordados.
- Eliezer: crear Android Compose con Retrofit + repositorio y ejecutar login/listado desde API.
- Equipo: revisar `docs/DECISIONES.md`; cerrar cambios en OpenAPI antes de generar módulos.

## Estado de validación del paquete
Se comprobó que los archivos JSON y el contrato YAML son legibles y que existe el catálogo de 20 modelos. **No se ejecutó `npm install`, `prisma validate`, la migración ni las compilaciones** en este entorno (no hubo acceso al registro npm ni a PostgreSQL). El equipo debe comprobarlos localmente antes de desplegar. Si Prisma detecta una incompatibilidad en el esquema, registrarla y corregirla en la rama API antes de migrar datos compartidos.
