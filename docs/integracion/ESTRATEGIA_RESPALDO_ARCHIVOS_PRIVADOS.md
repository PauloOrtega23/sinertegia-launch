# Estrategia de respaldo de archivos privados en Railway staging

## Alcance actual

La API conserva archivos privados en `/data/client-files`, configurado mediante
`CLIENT_STORAGE_LOCAL_PATH`. PostgreSQL no contiene los bytes: registra
`archivo.bucket`, `archivo.storage_key`, nombre, tipo MIME, tamaño y relaciones
con clientes o entregables. Por ello, un `pg_dump` por sí solo no permite una
restauración completa.

Esta estrategia no copia archivos durante la auditoría. Su ejecución requiere
una ventana autorizada y acceso operativo a Railway staging.

## Respaldo coordinado recomendado

1. Registrar el identificador del despliegue, fecha UTC y estado de
   `/api/v1/health/ready`.
2. Evitar cargas y publicaciones durante la ventana corta del respaldo. No se
   debe desmontar ni reemplazar el volumen.
3. Generar primero un `pg_dump` custom de PostgreSQL staging.
4. Crear desde un proceso temporal dentro del servicio un archivo `tar` de solo
   lectura de `/data/client-files`. El destino debe estar fuera del volumen
   respaldado y fuera del repositorio.
5. Generar un manifiesto con una línea por archivo: clave UUID, tamaño y SHA-256.
   No incluir nombres originales ni datos de contacto en nombres de archivo o
   logs.
6. Cifrar el paquete antes de transferirlo al almacenamiento de respaldos. La
   clave debe administrarse fuera de Git, Railway logs y el propio paquete.
7. Registrar SHA-256, tamaño, fecha UTC, despliegue y hash del `pg_dump` asociado.
8. Eliminar únicamente el archivo temporal creado para la transferencia después
   de verificar la copia externa. Nunca borrar el contenido de
   `/data/client-files`.

El respaldo de PostgreSQL y el del volumen deben compartir un identificador de
ejecución. Si no pueden obtenerse dentro de la misma ventana controlada, se debe
registrar expresamente que el par no es una instantánea atómica.

## Verificación

- Comprobar que el paquete cifrado no esté vacío y que pueda descifrarse en un
  directorio temporal aislado.
- Verificar el archivo `tar` con el modo de listado, sin extraer sobre staging.
- Recalcular el SHA-256 de cada archivo extraído y compararlo con el manifiesto.
- Restaurar el `pg_dump` en PostgreSQL temporal y consultar solo los registros
  cuyo `bucket` use almacenamiento local.
- Comparar cada `storage_key` referenciado con el manifiesto. Reportar archivos
  ausentes y archivos huérfanos; no eliminarlos automáticamente.
- Abrir una muestra controlada de tipos MIME permitidos usando datos QA, no
  documentos privados reales.

## Restauración segura

1. Restaurar PostgreSQL y archivos en recursos temporales nuevos.
2. Validar migraciones, conteos, manifiesto y `/health/ready` en el entorno
   aislado.
3. Para una recuperación real, detener temporalmente escrituras y volver a
   confirmar el destino exacto.
4. Copiar usando creación exclusiva: si una clave ya existe y su hash coincide,
   conservarla; si difiere, detener la restauración y reportar el conflicto.
5. No usar sincronizaciones con opción de borrado ni sobrescritura global.
6. Habilitar el servicio solamente después de verificar descargas autorizadas y
   aislamiento entre dos empresas QA.

## Protección y retención

- Mantener los respaldos cifrados, con acceso mínimo y auditoría de descargas.
- No almacenarlos en GitHub, artefactos públicos, el mismo volumen ni equipos sin
  cifrado de disco.
- Definir retención y eliminación segura con el responsable del proyecto; no se
  propone una política temporal sin aprobación.
- Probar periódicamente la restauración en infraestructura aislada. Un archivo
  generado pero nunca restaurado no se considera un respaldo verificado.

## Comprobaciones previas a automatizar

- Confirmar si el plan actual de Railway ofrece snapshots administrados del
  volumen y su procedimiento de restauración.
- Elegir almacenamiento externo cifrado y responsable de las claves.
- Definir la ventana de consistencia entre PostgreSQL y `/data`.
- Acordar retención, responsables y prueba periódica de recuperación.
