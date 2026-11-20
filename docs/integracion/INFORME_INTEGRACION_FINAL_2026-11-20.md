# Informe de integración final local — 2026-11-20

## Alcance y rama

- Repositorio: `PauloOrtega23/sinertegia-launch`.
- Rama de trabajo: `integracion/pruebas-android-api-20261113_181838`.
- Punto de partida: `a2863f6e55f22c62e61b80821725c30099e4dc27`.
- No se hizo merge a `main`, no se modificó Railway ni Vercel y no se escribieron datos en PostgreSQL compartido.
- Las pruebas con escritura utilizaron exclusivamente `localhost:56532/sinertegia_test` y la API local `localhost:4010`.

## Estado de ramas revisado

Después de `git fetch origin --prune`, los SHA remotos observados fueron:

| Rama remota | SHA | Commits exclusivos frente a integración |
| --- | --- | ---: |
| `main` | `8e7226e` | 0 |
| `feature/api-jedidah` | `8e7226e` | 0 |
| `feature/web-paulo` | `10bb801` | 0 |
| `feature/clientes-completo-diseno` | `8512b3c` | 0 |
| `feature/desarrollo-integral` | `62dcad0` | 0 |
| `feature/android-eliezer` | `f908151` | 2 |
| `integracion/pruebas-android-api-20261113_181838` | `a2863f6` | — |

No se mezcló completa `feature/android-eliezer`: `9752482` elimina masivamente partes del monorepositorio al comparar su historia divergente. De `f908151` se transportaron manualmente únicamente ajustes compatibles de presentación en `MainAppScreen.kt`; el resto ya estaba integrado o no debía reemplazar la implementación actual.

## Correcciones implementadas

### Android

- `avancePorcentaje` admite `null` y la interfaz muestra **Avance no disponible**, sin convertir ausencia de información en `0 %`.
- Solicitudes y reuniones exigen seleccionar un proyecto autorizado y envían los cuerpos reales de NestJS.
- Reuniones permiten elegir inicio y fin de forma independiente, validan el orden y serializan ISO 8601 con zona horaria explícita.
- Entregables muestran versiones reales, descargan el archivo con autorización y responden sobre una versión concreta.
- Los archivos descargados se abren mediante `FileProvider` desde caché privada; el JWT no se coloca en una URL pública.
- Un `401` invalida la sesión cifrada y conduce a reautenticación; no se inventó refresh móvil.
- Recuperación conserva respuesta genérica y no afirma que se envió correo.
- Se añadieron seis pruebas de repositorio/contrato más la prueba base existente.
- Se eliminó el criterio Gradle generado que forzaba un JRE incompleto; Gradle vuelve a utilizar el JDK 21 disponible.

### API y contratos

- Chat de tarea exige membresía activa del proyecto y participación real en la tarea, salvo ADMIN.
- Cada emisión WebSocket revalida el acceso; una conexión revocada se retira de la sala.
- Las pruebas HTTP cubren login móvil correcto/incorrecto, recuperación genérica y revocación de participación en chat.
- Se añadió un seed Android QA con guardia estricta para `localhost:56532/sinertegia_test` y limpieza selectiva.
- OpenAPI `0.9.3` documenta login y recuperación móviles y la sesión cliente.

### Web

- Un INTEGRANTE deja de enviar `asignadoAId`; solo ADMIN puede incluir asignación al actualizar solicitudes.
- `/meetings` queda dentro de las rutas protegidas.
- La renovación de sesión se coordina entre pestañas mediante Web Locks, con lease local como alternativa, sin exponer tokens HttpOnly.
- Se añadieron pruebas para permisos de solicitudes, protección de reuniones y coordinación de refresh.

### Documentación y entorno

- Se corrigieron las referencias obsoletas al puerto `55532`; el entorno aislado vigente usa `56532`.
- Android documenta Railway como URL predeterminada y la sobreescritura Gradle para QA local.

## Pruebas ejecutadas

### API

| Comprobación | Resultado |
| --- | --- |
| `npm run prisma:validate` | esquema válido |
| `npm run test:unit` | 27/27 |
| `npm run test:agenda` | 2/2 |
| `npm run test:flows` | 4/4 |
| `npm run build` | correcto |
| `scripts/Test-Clients-HttpIntegration.ps1` | 6/6 suites HTTP/WebSocket |

La integración aplicó únicamente las 12 migraciones ya existentes a `sinertegia_test`; no había migraciones pendientes y no se utilizó `migrate reset`.

### Web

| Comprobación | Resultado |
| --- | --- |
| `npm test` | 66/66 |
| `npm run typecheck` | correcto |
| `npm run build` | correcto, 29 páginas generadas |

No se modificaron hojas de estilo ni componentes del rediseño Premium. En esta jornada no se repitió una auditoría visual Playwright en navegador.

### Android

| Comprobación | Resultado |
| --- | --- |
| `gradlew testDebugUnitTest` | 7/7 |
| `gradlew lintDebug` | 0 errores, 32 advertencias y 1 sugerencia |
| `gradlew assembleDebug` | `BUILD SUCCESSFUL` |

El APK usa como `BuildConfig.API_BASE_URL`:

`https://sinertegia-launch-staging.up.railway.app/api/v1/`

Ruta local:

`apps/android/app/build/outputs/apk/debug/app-debug.apk`

Tamaño: `20,683,351` bytes. SHA-256: `A5BD82561255963156A6CC8F5F61CABBB81138B935C9330B028FB1FA318122C1`.

El AVD `Telefono` quedó en estado `offline` durante dos arranques en frío. Por ello no se afirma validación visual ni instalación del APK en emulador.

### Integración extrema a extremo local

Con cuentas ficticias y datos controlados se verificó en ejecución:

1. Login móvil de cuenta cliente.
2. Proyectos de la empresa y progreso `null` conservado por la API.
3. Solicitud creada por cliente, visible y actualizable por personal interno, y seguimiento visible por cliente.
4. Reunión propuesta por cliente, contrapropuesta interna y aceptación explícita hasta `CONFIRMED`.
5. Entregable y versión publicados, descarga autenticada con bytes exactos, respuesta del cliente y confirmación interna hasta `APPROVED`.
6. Persistencia de solicitud, reunión y entregable después de reiniciar NestJS y detener/iniciar PostgreSQL QA sin borrar su volumen.
7. Aislamiento entre dos empresas en las suites HTTP.
8. Revocación de sesión y permisos de chat en las suites HTTP/WebSocket.

Los registros del escenario manual fueron eliminados selectivamente por el seed QA. El contenedor quedó detenido y su volumen aislado se conservó.

## Hallazgos clasificados

### P0

No quedan hallazgos P0 conocidos después de las pruebas ejecutadas.

### P1 — almacenamiento privado no persistente en Railway

**Evidencia:** `ClientFileStorageService` usa una ruta local configurable mediante `CLIENT_STORAGE_LOCAL_PATH`. El estado real de Railway muestra `volumeMounts: []` para la API; solo PostgreSQL tiene `postgres-volume` en `/var/lib/postgresql/data`.

**Impacto:** un despliegue o reemplazo de instancia puede perder archivos de clientes, evidencias y versiones de entregables aunque sus metadatos permanezcan en PostgreSQL.

**Acción requerida antes del push/despliegue:** montar un volumen persistente exclusivo en la API y configurar `CLIENT_STORAGE_LOCAL_PATH`, o implementar/configurar un proveedor de objetos. Debe probarse carga, descarga y persistencia tras un redeploy antes de publicar.

### P2 — notificaciones para cuentas cliente

El esquema actual vincula notificaciones a usuarios internos. No existe contrato autorizado para notificaciones de cuentas cliente. Android no reutiliza ni simula el endpoint interno. Se requiere aprobar eventos, retención y modelo aislado por `clienteId` antes de implementarlo.

### P2 — advertencias de contrato y herramientas

- OpenAPI es válido, con 120 advertencias heredadas principalmente por `operationId`, respuestas 4xx y licencia faltantes.
- Node muestra advertencias de módulos sin `type: module` en pruebas `.mjs`; no provocan fallos.
- Android lint informa 32 advertencias y 1 sugerencia, sin errores.

### Limitación de validación

No se ejecutó la interfaz Android en emulador porque ADB no logró sacar el AVD del estado `offline`. Los contratos Retrofit, serialización, errores HTTP y compilación sí quedaron automatizados, pero la experiencia táctil debe revisarse en un emulador o dispositivo funcional.

## Railway y Vercel (solo lectura)

- Railway staging responde `200` en `/api/v1/health` y `/api/v1/health/ready`; readiness reporta base de datos lista.
- Despliegue activo observado: `16f06a77-8129-4e6d-8bb9-66660837a3f6`, estado `SUCCESS`, commit `66ba790877b20e3ea96f0f0a49225fdca0ea4a84`.
- La comprobación de Railway asociada a `a2863f6` figura como cancelada; no representa el despliegue activo.
- Vercel reporta éxito para `a2863f6` y la URL pública de login respondió HTTP 200.
- No se cambiaron variables, dominios, volúmenes ni credenciales.

## Commits locales creados

- `e3837db` — `fix(android): completar flujos cliente con API real`
- `a649be4` — `fix(api): reforzar contratos moviles y permisos de chat`
- `7b876cb` — `fix(web): alinear permisos y renovacion entre pestanas`

La documentación de este informe se registra en un commit separado. No se realizó push porque un nuevo despliegue de Railway, sin volumen de archivos en la API, presenta riesgo de pérdida de datos privados.

## Evaluación para merge a `main`

La integración local de contratos y datos está aprobada por las pruebas ejecutadas, pero **todavía no debe iniciar el merge a `main` ni desplegarse**. Primero debe resolverse y comprobarse la persistencia de archivos en Railway. También se recomienda completar una pasada funcional Android en dispositivo o emulador antes de la promoción final.
