# Sinertegia Launch - Premium UX V6

**Base:** Premium V5. **Alcance:** interfaz web; sin migraciones ni cambios de negocio.

## Cambios
- Toast flotante para mensajes de acciones del servidor en páginas autenticadas, con estado accesible, cierre y desaparición automática.
- Skeletons por ruta representando dimensiones de títulos, KPIs, tablas, fichas y conversaciones.
- Detalle de tarea con índice de secciones, información agrupada y contadores de subtareas/checklist; no se calculan porcentajes no aprobados.
- Bandeja y ficha de Solicitudes rediseñadas, conservando seguimiento, asignación y comentarios reales.
- Chat general mejor presentado sin alterar protocolo WebSocket ni permisos.
- Reportes con mejor padding y separación de títulos, indicadores, barras, tablas y listas.
- Se mantuvieron idénticos los archivos de Kanban y Gantt y sus reglas.

## Verificaciones
- `node --experimental-strip-types --test tests/*.test.mjs`: 32/32.
- TypeScript/TSX: análisis sintáctico de 88 archivos, 0 errores.
- CSS V6: análisis de reglas y declaraciones, 0 errores.
- `npm ci --offline` no disponible (falta un paquete en la caché), por lo tanto **no se ejecutó** el build de Next.js ni `tsc --noEmit` aquí.

## Pruebas manuales pendientes
- Confirmar que `message/error` aparece como toast sin banda visible y puede cerrarse.
- Navegar entre páginas con conexión lenta: verificar skeleton y transiciones.
- Revisar asignación y comentarios de Solicitudes con usuario autorizado.
- Revisar Chat con dos usuarios y reconexión real.
- Revisar Tareas, Reportes y responsive, incluyendo registros largos.
