# Guía de pruebas en Windows — entrega integral de revisión

**Proyecto:** Sinertegia Launch · **Actualizado:** 7 de noviembre de 2026

Esta guía prueba la **API y la web**, no Android. La versión entregada **no debe considerarse lista para producción**: hay reglas pendientes y las últimas migraciones y pruebas HTTP aún requieren validación en el equipo del usuario.

## 0. Preparación segura

1. **Conserva tu carpeta original** `C:\Users\paulo\Desktop\SinertegiaLaunch`; no sobrescribas el código que pudiera haber modificado Codex desde que preparaste el ZIP.
2. Extrae `SinertegiaLaunch_ENTREGA_INTEGRAL_REVISION.zip` en una **carpeta distinta** (por ejemplo `C:\Users\paulo\Desktop\SinertegiaLaunch_Pruebas`). Al extraer, confirma cuál carpeta contiene `apps`, `contracts`, `docs` y `scripts`.
3. Instala y abre Docker Desktop. Usa Node.js 24 LTS o una versión compatible con Next.js 16, Prisma 7 y la sintaxis `--experimental-strip-types`. Comprueba `node -v`, `npm -v` y `docker version`.
4. No introduzcas credenciales reales ni copies `.env` del proyecto original. **Todas las pruebas descritas aquí usan la base `sinertegia_test` en el puerto 55532.**
5. Abre PowerShell en la raíz de la copia extraída. Los comandos `npm ci` requieren acceso a Internet para instalar dependencias del registro npm.

## 1. Instalar y validar sin modificar datos

En PowerShell, desde la raíz de la copia extraída:

```powershell
cd .\apps\api
npm ci
npx prisma validate
npx prisma generate
npm run test:unit
npm run test:agenda
npm run test:flows
npm run build

cd ..\web
npm ci
npm run test:calendar
npm run test:tasks
npm run typecheck
npm run build
cd ..\..
```

**No ejecutes `prisma migrate reset` ni `migrate dev` sobre tu base habitual.** Si alguno de los comandos falla, guarda la salida completa y no continúes a la siguiente fase hasta identificar la causa.

## 2. Integración HTTP + WebSocket con PostgreSQL aislado

Desde la raíz de la copia, con Docker Desktop encendido:

```powershell
.\scripts\Test-Clients-HttpIntegration.ps1
```

El script fija `DATABASE_URL` y `TEST_DATABASE_URL` a `localhost:55532/sinertegia_test`, arranca PostgreSQL 17 de pruebas, aplica `prisma migrate deploy` **solo en esa base**, inicia API en el puerto **4010**, ejecuta las suites HTTP y detiene los servicios que inició. El volumen de pruebas se conserva; no usa `migrate reset`.

**Objetivo de la nueva entrega:** seis suites HTTP, incluida `src/meetings/client-flows.http.spec.ts`, que valida propuestas y contrapropuestas de reunión, publicación y revisión de entregables, aislamiento A/B y recuperación de contraseña de cliente. La sexta suite es **nueva y no se ejecutó en el entorno de creación de este ZIP**; no des por aprobada la integración hasta obtener el resultado en tu equipo.

Si el script falla, comparte la salida de PowerShell sin contraseñas. Comprueba también que los puertos 55532 y 4010 estén libres.

## 3. Abrir la web con datos ficticios en la base aislada

Esta fase crea registros de demostración **solo en `sinertegia_test`**. Ejecuta los comandos en **tres terminales PowerShell distintas**.

### Terminal A: PostgreSQL de pruebas

Desde la raíz de la copia:

```powershell
docker compose -p sinertegia-launch-clients-it -f docker-compose.integration.yml up -d db
```

Espera a que el contenedor reporte `healthy` con:

```powershell
docker compose -p sinertegia-launch-clients-it -f docker-compose.integration.yml ps
```

### Terminal B: API NestJS

Desde la raíz de la copia:

```powershell
cd .\apps\api
$env:DATABASE_URL = 'postgresql://sinertegia_test:sinertegia_test_only@localhost:55532/sinertegia_test?schema=public'
$env:PORT = '4010'
$env:JWT_SECRET = 'manual-test-secret-NOT-FOR-PRODUCTION-2026-12345'
$env:WEB_ORIGIN = 'http://localhost:3000'
$env:SEED_ADMIN_EMAIL = 'admin.pruebas@sinertegia.test'
$env:SEED_ADMIN_PASSWORD = 'ManualSoloPruebas2026!'
$env:PASSWORD_RESET_DELIVERY_MODE = 'disabled'
$env:CLIENT_STORAGE_LOCAL_PATH = Join-Path $env:TEMP 'sinertegia-manual-files'
$env:NODE_ENV = 'development'

npx prisma migrate deploy
npx prisma generate
npm run seed
npm run start:dev
```

**Verificación:** `http://localhost:4010/api/v1/health` debe responder; Swagger está en `http://localhost:4010/docs`. Deja esta terminal abierta.

Nunca copies las credenciales de prueba a tu entorno real; el secreto anterior es un valor público de ejemplo, válido únicamente para pruebas locales.

### Terminal C: Next.js

Desde la raíz de la copia:

```powershell
cd .\apps\web
$env:API_BASE_URL = 'http://127.0.0.1:4010/api/v1'
npm run dev
```

Abre `http://localhost:3000/login` e inicia sesión con:

- Correo: `admin.pruebas@sinertegia.test`
- Contraseña: `ManualSoloPruebas2026!`

**Atención:** las rutas públicas de la API para clientes se prueban con tokens `kind: CLIENT` por Swagger/Postman o con la suite HTTP; los clientes no tienen acceso al login interno web. El formulario de Reuniones interno muestra propuestas solo cuando ya existe una propuesta real de un cliente.

## 4. Lista de verificación manual

- [ ] Login, dashboard, navegación y logout internos.
- [ ] Clientes: contactos, observaciones, archivos privados e invitaciones.
- [ ] Proyectos: listado, alta con responsable principal, detalle y archivado.
- [ ] Tareas: edición, colaboradores, dependencias, subtareas y archivos.
- [ ] Kanban: mover tarjeta con ratón y teclado; recargar y comprobar persistencia.
- [ ] Gantt: ver fechas y dependencias; **no esperar propagación automática hasta resolver P-03**.
- [ ] Chat: abrir dos navegadores/sesiones internas y comprobar entrega; probar acceso no autorizado.
- [ ] Agenda: vistas mes, semana, día y lista; revisar último día del rango.
- [ ] Solicitudes externas, Notificaciones, Productividad y Reportes.
- [ ] PDF y Excel: descargar, abrir y comprobar filtros y permisos.
- [ ] Reuniones: propuesta de cliente → respuesta interna → contrapropuesta → aceptación expresa de cliente.
- [ ] Entregables: versión nueva privada → publicación manual → respuesta cliente → confirmación oficial interna.
- [ ] Ajustar tamaño de ventana; revisar legibilidad, foco por teclado, y cualquier indicador rojo `1 Issue` de Next.js.

Para la ruta completa de Reuniones/Entregables se recomienda ejecutar primero la nueva suite aislada: crea sus propias cuentas y empresas de prueba y las elimina selectivamente. Para una demostración visual persistente deberás crear esos registros de forma controlada mediante la API y conservar sus credenciales de prueba.

## 5. Cerrar los servicios de prueba

Detén Next y Nest con `Ctrl+C` en sus terminales. Después, desde la raíz:

```powershell
docker compose -p sinertegia-launch-clients-it -f docker-compose.integration.yml stop db
```

`stop` **no borra el volumen**. No utilices `down -v` ni `prisma migrate reset`.

## 6. Si algo falla

- **`npm ci`**: confirma Internet, versión de Node/npm y que estás en el directorio correspondiente (`apps/api` o `apps/web`).
- **`PrismaClientValidationError` / `Unknown argument`**: vuelve a ejecutar `npx prisma generate` **después** de instalar dependencias y aplicar las nuevas migraciones en la base aislada.
- **`P1001` / conexión rechazada**: comprueba Docker y `localhost:55532`.
- **`EADDRINUSE`**: libera el puerto 4010 o 3000; el script de pruebas no debe dirigirse a otra API.
- **401 en web**: comprueba las credenciales de `seed`, el secreto JWT de la terminal API y la configuración `API_BASE_URL` de la terminal web.
- **Error de Next.js / componente**: abre la superposición de error en el navegador y comparte la traza junto con la salida de ambas terminales.
- **Recuperación por correo**: `PASSWORD_RESET_DELIVERY_MODE=disabled` no envía correos por diseño; requiere proveedor/configuración reales para funcionar fuera de pruebas.

## 7. Restricciones para la entrega escolar

Antes de declarar terminada la plataforma faltan decisiones P-01/P-02/P-03/P-06/P-07/P-08, revisión de Jedidah, integración de Android por Eliezer, validación visual real y decisión de despliegue. Las migraciones creadas por ChatGPT deben revisarse **antes** de promoverlas a una base de datos compartida.
