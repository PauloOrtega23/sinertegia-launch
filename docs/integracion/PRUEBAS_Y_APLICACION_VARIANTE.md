# Validación de variante de integración (Windows)

**No colocar directamente esta versión en `main`: contiene cambios técnicos pendientes de compilación y QA.** Se distribuye aparte precisamente porque el requerimiento inicial fue preservar Web y Android. Ninguna pantalla Compose o página Next.js fue modificada.

## Aplicación en rama separada

1. Conserva tu repositorio original y cualquier cambio local. Ejecuta `git status` y comprueba que esté limpio.
2. Crea rama `integracion/pruebas-android-api` a partir de la rama `integracion/sinertegia-20261113` usando `git switch -c integracion/pruebas-android-api`.
3. En la carpeta raíz del repo, aplica el parche descargado (siempre primero `git apply --check ruta\al\parche.patch`). Alternativamente copia solo los archivos cambiados de la variante técnica, nunca bases, `node_modules` ni carpetas `.git`.
4. Ejecuta `git diff --stat` y revisa diferencias. La Web y `ui/screens` de Android deben permanecer intactos.
5. Ejecuta las verificaciones y pruebas de las secciones siguientes. Haz commit solo después de revisar los resultados.

## Verificación estática

```powershell
node .\scripts\Check-Sinertegia-Integration.mjs
```

## NestJS (sin tocar base habitual)

```powershell
cd .\apps\api
npm ci
npx prisma validate
npm run test:unit
npm run test:agenda
npm run test:flows
npm run build
cd ..\..
```

Para pruebas HTTP/WebSocket y migraciones, usa `scripts/Test-Clients-HttpIntegration.ps1`: requiere Docker y su base aislada `sinertegia_test` en puerto 56532. **Revisa primero su contenido y verifica los puertos; no ejecutar sobre la BD habitual.**

## Web

```powershell
cd .\apps\web
npm ci
npm test
npm run typecheck
npm run build
cd ..\..
```

## Android

```powershell
cd .\apps\android
# Para emulador en misma PC, la URL por defecto es http://10.0.2.2:4000/api/v1/
.\gradlew.bat :app:assembleDebug
# Para celular físico o pruebas desde Internet, seleccionar API Railway HTTPS antes del build:
$env:SINERTEGIA_API_BASE_URL = 'https://TU-API.up.railway.app/api/v1/'
.\gradlew.bat :app:assembleDebug
```

Debido a que el BuildConfig incluye la URL durante la compilación, **cambiar la URL exige reconstruir el APK**. Para probar la API local con emulador, asegúrate de que NestJS escuche en puerto 4000; para Railway usa staging real con HTTPS.

## Escenarios de prueba manual

- [ ] Con credenciales falsas, el login debe FALLAR (antes se simulaba éxito).
- [ ] Con la API apagada, el inicio de sesión debe fallar y nunca mostrar datos ficticios.
- [ ] Con un correo cliente único y cuenta activada, obtener JWT `kind=CLIENT` y `GET /client/me` exitoso.
- [ ] Verificar que un JWT CLIENT no abra `/projects` internos, `/notifications` de equipo ni otras rutas privadas.
- [ ] Probar cliente A/B: nunca recibir proyectos, entregables, comentarios ni reuniones de otra empresa.
- [ ] Comprobar que el mismo proyecto/solicitud aparece en Web y en la API, y que el móvil usa los identificadores correctos.
- [ ] Activación de invitación: se requieren token largo y código; pegar `TOKEN:CODIGO` en campo único existente. No usar contraseña de prueba.
- [ ] Revisión de entregables aprobados/cambios solicitados: guardar en PostgreSQL y reflejar en Web.
- [ ] Validar errores 401, 403, 404, 429 y 500 (actualmente sin límite 429 dedicado en login móvil).
- [ ] No intentar validar avance porcentual sin decisión P-01; tampoco reuniones sin fecha fin P-06.
- [ ] Crear y aceptar alternativa real de reunión; garantizar ACL y persistencia.
- [ ] Probar en dispositivo físico por HTTPS de staging, no en producción.

## Pendientes conocidos que impiden la promoción a main

Progreso (`null` de backend), selección de duración de reunión, notificaciones CLIENT y lectura, descarga autenticada de archivos, gestión de token CLIENT vencido y renovación de sesión, protección de login ante intentos masivos, proveedor de recuperación real y eliminación del botón de prueba visible en la UI.

Si `npm ci`, `npm run build` o `assembleDebug` falla, conservar la salida exacta y no hacer merge todavía.
