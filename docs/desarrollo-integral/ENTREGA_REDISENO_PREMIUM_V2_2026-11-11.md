# Sinertegia Launch — entrega UX Proyectos y Tareas (11-11-2026)

## Alcance de esta entrega

Se ha trabajado sobre `SinertegiaLaunch_PARA_CHATGPT_20261111_165547.zip`, sin usar una copia anterior del repositorio.

- **Proyectos:** sección **A mi cargo**, **Donde participo** y **Todos los proyectos**. Conteos reales consultados en NestJS, filtro y paginación conservados. Un proyecto principal no se duplica como participación.
- **Espacio de proyecto:** pestaña propia **Tareas**, seleccionada al entrar; muestra jerarquía padre/subtareas, conteos de subtareas completadas, estado, prioridad, plazo, responsable y dependencias distintas de las subtareas. Se conservan Resumen, Kanban, Gantt, Chat y Reportes.
- **Creación de tareas:** si se inicia desde un proyecto, se conserva el proyecto sin repetir un selector previo; colaboradores mediante casillas comprensibles, selección de responsable opcional, aclaraciones y retorno al detalle de la tarea tras crearla. Se mantienen controles de NestJS.
- **Vista global:** **Mis tareas** por responsable o colaborador, alternando con el conjunto de proyectos accesibles. Enlaza a cada proyecto y al detalle de tarea.
- **Dashboard:** pendientes propios, vencidas, hoy, semana, próximos proyectos a cargo y participación; accesos directos. Conserva indicadores operativos del portafolio con etiquetas explícitas.
- **Navegación:** el menú se adapta en el servidor al usuario autenticado; **Usuarios y permisos** solo se muestra a ADMIN. Clientes permanece visible para integrantes porque la API actual permite consulta de directorio, pero su creación/edición sigue restringida por NestJS.
- **Estética:** hoja global incremental `workspace-redesign.css` inspirada en las referencias guardadas bajo `docs/diseno/referencias-premium-v2`; azul marino, dorado, superficies marfil, Sora/Inter.
- **API sin migraciones:** `GET /projects?scope=lead|member|all` con `scopeCounts`, `GET /tasks?mine=true` para asignaciones y colaboraciones.
- **Contratos:** OpenAPI actualizado a v0.9.2.

## Seguridad y compatibilidad

- No se ha añadido ni modificado ninguna migración de Prisma.
- No se requieren nuevos campos de base de datos; no ejecutar `migrate reset`, `db push --force-reset` ni borrar volúmenes.
- No hay modificaciones en `apps/android` ni archivos `.env`, claves, credenciales o carpetas de dependencias.
- El integrador automático compara hash SHA-256 con el ZIP recibido. No sobrescribe el compresor: ese archivo puede seguir actualizándose por separado con Codex. Si cambiaste algún archivo desde que lo comprimiste, **se detendrá sin sobrescribir**. Puedes enviarnos otro ZIP para reconciliar.
- Crea un respaldo de todos los archivos que modifica y permite revertir manualmente copiando desde ese respaldo.

## Pruebas realizadas en el entorno de esta entrega

- Parseo TypeScript de 131 archivos sin errores sintácticos.
- `node --experimental-strip-types --test apps/web/tests/*.test.mjs`: 15/15 (calendario, tareas y prioridades).
- `node --experimental-strip-types --test` para Agenda, Reuniones y Entregables API: 6/6.
- **No verificados aquí:** `npm run build`, `npm run typecheck`, pruebas NestJS, PostgreSQL real ni prueba visual en navegador. En este entorno `npm ci` no terminó y no hay dependencias completas.
- Por tanto, **no se declara que el fallo manual de creación de tareas esté resuelto**. Se mejoró el recorrido y se agregaron pruebas unitarias de creación sin responsable; confirma con la API y registros locales.

## Validación local obligatoria tras instalar

Desde el proyecto:

```powershell
cd C:\Users\paulo\Desktop\SinertegiaLaunch\apps\api
npm run prisma:validate
npm run build
npm run test:unit
npm run test:agenda
npm run test:flows

cd ..\web
npm run typecheck
npm run build
npm run test:calendar
npm run test:tasks
npm run test:priorities
```

No ejecutes integración sobre DB habitual sin un respaldo y sin determinar expresamente el alcance.

## Prueba manual prioritaria

1. Accede como `admin.qa@sinertegia.test`.
2. En Proyectos, abre **A mi cargo**, **Donde participo** y **Todos**. Compara la clasificación con responsable real.
3. Abre un proyecto QA activo y entra a **Tareas**; revisa estructura padre/subtareas y las dependencias.
4. Haz clic en **Nueva tarea** dentro de ese proyecto. Crea una sin responsable con solo título; comprueba persistencia.
5. Crea otra con responsable y un colaborador diferente; revisa los errores si los hubiera.
6. Abre una tarea, entra en **Editar tarea**, añade subtarea y dependencia (una relación a la vez), vuelve al proyecto.
7. Comprueba el Dashboard personal con una tarea vencida, una de hoy y una futura. Las completadas/canceladas no deben aparecer como pendientes.
8. Entra como integrante y valida que no aparece Usuarios y permisos en la barra lateral ni en móvil, sin alterar las ACL de API.
9. Revisa las vistas Kanban/Gantt existentes para detectar regresiones.

## Pendientes explícitos

- La política P-01 sobre el porcentaje de progreso parcial permanece sin resolver; solo se muestran conteos de subtareas finalizadas.
- El Gantt actual sigue siendo principalmente una vista con edición de fechas, no un planificador de dependencias automático completo.
- Inventario y solicitudes internas no se han implementado en este paquete.
- Comportamientos detectados como error de creación/edición en las pruebas manuales anteriores requieren confirmación funcional con la instalación real.
