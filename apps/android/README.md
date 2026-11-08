# Eliezer — inicio de Android

No se incluye un proyecto Android compilable aquí: créalo con **Android Studio > New Project > Empty Activity**, Kotlin + Jetpack Compose, paquete `mx.edu.sinertegia.launch` y mínimo Android 8 / API 26 (propuesta pendiente de validación de dispositivos).

Después:
1. Añadir Retrofit y OkHttp mediante el `build.gradle.kts` generado por Android Studio.
2. Copiar/adaptar los modelos de `ejemplos/ApiModels.kt` y `ejemplos/SinertegiaApi.kt` a `app/src/main/java/mx/edu/sinertegia/launch/data/remote/`.
3. Añadir permiso `android.permission.INTERNET` en el manifest.
4. Para emulador Android, usar `http://10.0.2.2:4000/api/v1/` **solo en desarrollo** y configurar autorización temporal de cleartext únicamente en el build debug. En el dispositivo físico, localhost NO es la computadora; usar URL HTTPS accesible de Railway.
5. Crear `LoginScreen`, `TaskListScreen`, `TaskDetailScreen` con MVVM + Repository; guardar tokens con almacenamiento protegido, nunca en código ni logs.
6. Una vez expuesto el backend, consultar `POST /auth/login` y `GET /tasks/mine` con Bearer.

La versión de Compose/AGP/Kotlin se elegirá desde la plantilla oficial de Android Studio instalada en el equipo para evitar incompatibilidades. No subir tokens, claves o contraseñas al repositorio.
