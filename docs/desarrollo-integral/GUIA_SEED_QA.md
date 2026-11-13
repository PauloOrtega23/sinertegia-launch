# Escenario QA de Sinertegia Launch

**Archivo:** `apps/api/prisma/seed-qa.ts`  
**Ejecutor:** `scripts/Cargar-Seed-QA.ps1`

## Objetivo

Poblar la base de **desarrollo local** con datos **100 % ficticios** y conectados entre sí para probar la web y preparar pruebas de Android. **No sustituye** el seed administrativo existente, no hace reset y no borra registros. En ejecuciones sucesivas usa IDs fijos y `upsert` para evitar duplicados.

El script fue diseñado a partir del esquema Prisma de la entrega integral del 7 de noviembre de 2026. Como la copia local puede haber cambiado posteriormente por Codex, revisa y valida la compatibilidad **antes** de cargarlo.

## Contenido del escenario

- 5 usuarios internos: ADMIN, INTEGRANTE autorizado a crear proyectos, integrantes sin ese permiso y usuario sin proyectos.
- 5 empresas cliente, 5 contactos, observaciones, una empresa inactiva, 2 cuentas cliente de demostración.
- 2 invitaciones cerradas (vencida y revocada); no hay invitaciones activas ni enlaces reales.
- 7 proyectos, incluido uno archivado, con miembros y responsable principal único.
- 18 tareas distribuidas entre siete estados, con prioridades, vencimientos, subtareas, checklist por propietario, colaboradores y dependencias sin ciclos.
- 4 solicitudes con comentarios y separación de empresas.
- 4 reuniones: propuestas, contrapropuestas, confirmadas y rechazadas.
- 4 entregables y sus versiones, respuestas de clientes y archivos descargables reales.
- 1 evento de agenda, 3 mensajes de chat, 4 notificaciones, contribuciones de productividad y adjuntos privados de prueba.

La cantidad en consola indica registros **presentes o revisados**, no necesariamente creados en esa ejecución.

## Seguridad

- Solo acepta `DATABASE_URL` apuntando a `localhost:5433/sinertegia` (o `127.0.0.1:5433/sinertegia`).
- Rechaza `NODE_ENV=production`.
- Requiere confirmación interactiva y contraseña para las cuentas ficticias.
- **No aplica migraciones**: confirma que estén al día antes de cargar.
- No usa archivos de clientes reales, correos reales ni contactos con remitentes externos.
- No envía correos.
- Los registros se distinguen por `QA ·` y `[QA-SINERTEGIA]`.
- No se debe ejecutar contra producción o bases compartidas.
- El script escribe archivos descargables privados en `CLIENT_STORAGE_LOCAL_PATH` o, por defecto, en `apps/api/.data/client-files`. Usa la **misma ruta** de almacenamiento que la API durante la prueba.

## Instalación y ejecución en Windows

1. Extrae el ZIP **encima de la raíz del proyecto** `C:\Users\paulo\Desktop\SinertegiaLaunch` (agrega archivos; **no reemplaza** tu `prisma/seed.ts`).
2. Conserva el respaldo de `pg_dump` creado antes de las migraciones o realiza uno nuevo antes de insertar datos.
3. Comprueba que PostgreSQL local esté funcionando y que las migraciones de `sinertegia` estén aplicadas.
4. Abre PowerShell y ejecuta:

```powershell
cd "C:\Users\paulo\Desktop\SinertegiaLaunch"
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\Cargar-Seed-QA.ps1"
```

5. Cuando lo solicite, escribe `CARGAR_QA` y define una contraseña de **al menos 12 caracteres** para las cuentas de demostración (no se muestra en pantalla).
6. Revisa el resumen que muestra la terminal. Reinicia `INICIAR_SINERTEGIA.bat` para probarlo en el navegador.

Si se interrumpe la ejecución, **no ejecutes `prisma migrate reset`**. El seed es repetible; diagnostica el error antes de reintentarlo.

## Accesos internos de demostración

| Perfil | Correo |
|---|---|
| ADMIN | `admin.qa@sinertegia.test` |
| Coordinación, puede crear proyectos | `coordinacion.qa@sinertegia.test` |
| Diseño, integrante | `diseno.qa@sinertegia.test` |
| Contenido, integrante | `contenido.qa@sinertegia.test` |
| Integrante sin proyectos | `sinproyectos.qa@sinertegia.test` |

Todos usan **la contraseña que estableciste al ejecutar el seed**. No se altera tu cuenta de administrador original.

## Cuentas ficticias de cliente Android

- Café Bruma: `cliente.bruma@sinertegia.test`.
- NovaFit: `cliente.novafit@sinertegia.test`.

Usan la misma contraseña QA elegida al cargar el seed. Para iniciar sesión Android/API el contrato de autenticación también requiere `clienteId`: obtén el UUID desde el perfil de la empresa correspondiente. **No pueden iniciar sesión en la web administrativa**.

## Pruebas recomendadas

1. Ingresa como ADMIN y revisa Dashboard, Clientes, Proyectos, Tareas, Kanban, Gantt (solo funcionalidades existentes), Chat, Productividad, Agenda, Solicitudes, Reuniones, Entregables, Reportes, Usuarios y Notificaciones.
2. Entra como Coordinación y verifica qué proyectos ve y qué acciones puede ejecutar.
3. Entra como Diseño y confirma que **no** pueda crear proyectos ni modificar recursos ajenos a su alcance.
4. Entra como integrante sin proyectos y verifica que no vea proyectos a los que no pertenece.
5. Descarga los archivos QA de Clientes, Tareas y Entregables. Si da 404, comprueba que la API usa la misma carpeta local de almacenamiento que el seed.
6. Con las dos cuentas cliente verifica aislamiento: cada una debe ver solo sus propios proyectos, solicitudes y entregables publicados.
7. Crea nuevas invitaciones desde la web para probar el flujo de activación real: las invitaciones sembradas son solo ejemplos de vencimiento/revocación.

## Limitaciones

Esta semilla no crea módulos inexistentes. **Inventario y solicitudes internas** permanecían sin implementación completa en el esquema utilizado. El Gantt y algunos cálculos de progreso siguen sujetos a reglas de negocio pendientes. Las versiones privadas de entregables se muestran solo al personal autorizado. No prueba por sí sola todos los endpoints, permisos o servicios de correo.

**Verificación técnica:** la sintaxis TypeScript del archivo fue revisada mediante `typescript.transpileModule`, sin errores de parseo. La ejecución real contra Prisma/PostgreSQL y el typecheck completo deben realizarse en la computadora con las dependencias instaladas; no se han ejecutado en este entorno.
