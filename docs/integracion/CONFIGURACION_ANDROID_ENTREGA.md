# Configuración Android para integración y futuras entregas

## Estado verificado de integración

- `applicationId` y `namespace`: `com.example.proyecto9no`.
- Nombre visible: `Sinertegia Launch`.
- Versión actual: `versionCode = 1`, `versionName = 1.0`.
- API predeterminada: Railway staging mediante HTTPS y con `/api/v1/` final.
- Sobrescritura local: propiedad Gradle `sinertegiaApiBaseUrl` o variable
  `SINERTEGIA_API_BASE_URL`.
- Release rechaza URLs sin HTTPS; Debug permite `10.0.2.2` para emulador.
- Las sesiones se almacenan cifradas y los APK Debug conservan la firma de
  depuración del equipo actual.

Esta configuración es adecuada para pruebas de integración. El APK de esta fase
no debe apuntar a Production ni distribuirse como Release.

## Recomendación para versiones posteriores

1. Mantener `applicationId` para conservar compatibilidad con instalaciones y
   datos cifrados existentes.
2. Incrementar `versionCode` en cada artefacto distribuido y usar un
   `versionName` semántico acordado por el equipo. No reutilizar códigos ya
   publicados.
3. Declarar sabores o configuración equivalente para `staging` y `production`,
   cada uno con URL HTTPS explícita. Mantener el valor predeterminado del código
   en staging hasta autorizar Production.
4. Conservar Debug con la clave de depuración. Para Release, crear y custodiar un
   keystore exclusivo fuera de Git; documentar alias, responsables, respaldo y
   recuperación sin registrar contraseñas.
5. No instalar una Release firmada con otra identidad sobre la app Debug y
   presentarla como actualización compatible. Verificar siempre el certificado
   con `apksigner verify --print-certs`.
6. Incorporar en CI: pruebas unitarias, lint, `assembleDebug`, verificación HTTPS
   de Release y comprobación de `applicationId`, etiqueta y URL generada.

## Lista previa a distribución

- Confirmar commit exacto y árbol de trabajo.
- Ejecutar `testDebugUnitTest`, `lintDebug` y `assembleDebug`.
- Inspeccionar `BuildConfig.API_BASE_URL` y metadatos del APK.
- Comparar SHA-256 del certificado con el artefacto anterior compatible.
- Calcular tamaño y SHA-256 del APK.
- Probar instalación, inicio de sesión, renovación, cierre de sesión y
  aislamiento entre dos cuentas QA en un dispositivo autorizado.
