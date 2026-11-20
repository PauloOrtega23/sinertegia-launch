# Sinertegia Launch Android

Aplicación Kotlin + Jetpack Compose para cuentas `CLIENT`. No utiliza las sesiones internas `ADMIN`/`INTEGRANTE` de la Web.

## Configuración de API

La URL se centraliza en `BuildConfig.API_BASE_URL` y debe terminar en `/api/v1/`.

- Valor predeterminado: `https://sinertegia-launch-staging.up.railway.app/api/v1/`.
- Emulador contra la API QA local: `gradlew.bat assembleDebug -PsinertegiaApiBaseUrl=http://10.0.2.2:4010/api/v1/`.
- Dispositivo físico contra QA local: usa una URL HTTPS o la IP accesible de la computadora; nunca `localhost`.
- Release rechaza cualquier URL que no utilice HTTPS.

También se admite la variable `SINERTEGIA_API_BASE_URL`. No guardes tokens ni credenciales en propiedades Gradle.

## Compilación

Requiere Android SDK y un JDK completo compatible (JDK 21 verificado). Desde esta carpeta:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-21.0.8.9-hotspot'
.\gradlew.bat testDebugUnitTest
.\gradlew.bat lintDebug
.\gradlew.bat assembleDebug
```

El APK queda en `app/build/outputs/apk/debug/app-debug.apk`.

## Contratos móviles vigentes

- Activación: `POST client-auth/activate`.
- Login móvil: `POST client-auth/mobile/login`.
- Recuperación: `POST client-auth/password/mobile-forgot`.
- Perfil, proyectos, solicitudes, reuniones y entregables: rutas bajo `client/`.

El JWT móvil dura 15 minutos y actualmente no existe refresh para cuentas cliente. Un HTTP 401 elimina la sesión local cifrada y solicita reautenticación; no debe convertirse en una lista vacía.
