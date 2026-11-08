# Entorno local seguro

1. Copia `.env.docker.example` como `.env.docker` y completa las credenciales locales ya usadas por el volumen PostgreSQL. Este archivo está ignorado por Git.
2. Copia `apps/api/.env.example` como `apps/api/.env` y configura `DATABASE_URL`, `JWT_SECRET` y las credenciales de seed locales.
3. Copia `apps/web/.env.example` como `apps/web/.env.local`.
4. Ejecuta `INICIAR_SINERTEGIA.bat` con doble clic.

El lanzador no instala paquetes, no ejecuta migraciones, no recrea volúmenes y no mata procesos. Si un puerto está ocupado por otro servicio, termina con un diagnóstico para evitar iniciar una instancia en un puerto alternativo.

## Volumen existente

PostgreSQL conserva su contraseña inicial dentro del volumen. Cambiar `POSTGRES_PASSWORD` en `.env.docker` no actualiza esa contraseña: si ya existe el volumen, use el valor histórico o cambie la contraseña manualmente desde una sesión autenticada de PostgreSQL. No elimine el volumen para resolver una discrepancia.
