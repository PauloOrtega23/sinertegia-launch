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
- Renovación rotatoria: `POST client-auth/mobile/refresh`.
- Cierre y revocación: `POST client-auth/mobile/logout`.
- Recuperación: `POST client-auth/password/mobile-forgot`.
- Perfil, proyectos, solicitudes, reuniones y entregables: rutas bajo `client/`.

El JWT móvil dura 15 minutos. La credencial de renovación se almacena exclusivamente en `EncryptedSharedPreferences`, rota en cada uso y conserva un vencimiento absoluto máximo de 30 días. Android serializa renovaciones concurrentes, renueva anticipadamente o tras un único HTTP 401 y elimina la sesión local cuando la API confirma revocación o vencimiento. Un error temporal de red o HTTP 5xx no borra una sesión todavía recuperable.

La migración `20261120200000_client_mobile_sessions` debe desplegarse en la API antes de distribuir un APK que consuma este contrato. La API anterior no devuelve `refreshToken` ni `refreshExpiresIn`.
