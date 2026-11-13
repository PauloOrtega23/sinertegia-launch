# Sinertegia Launch · Premium V4 (iteración visual)

## Base
Se parte del proyecto completo Premium V3 enviado y validado en Windows. Esta entrega **no cambia** Prisma, API, Android, migraciones ni datos. No se requiere `prisma migrate deploy`.

## Alcance de esta actualización
- **Identidad:** recursos PNG oficiales del kit entregado a Eliezer, sin reinterpretaciones; logo oscuro en sidebar/login, claro para superficies claras; icono oficial de aplicación.
- **Dashboard:** colores semánticos para urgencias, tamaños consistentes, separación de análisis para reducir paneles vacíos, mejora de contraste. Todas las cifras provienen de los mismos endpoints existentes.
- **Workspace del proyecto:** título de alto contraste; las seis pestañas mantienen su comportamiento y ahora muestran más claramente la selección activa.
- **Tarea:** título, proyecto, estado, prioridad y responsable en cabecera contrastada; información y apartados organizados con separaciones claras. No se modifican acciones ni roles.
- **Kanban:** selector *En curso / Cerradas / Todas*; permite consultar cinco o dos columnas en lugar de siete a la vez. Sigue preservando siete estados, guardado optimista y arrastre/controles.
- **Gantt:** eje de fechas real, barras sobre una cuadrícula legible, dependencias visibles y edición existente de fechas; no se inventa avance parcial ni se cambian las reglas P-03.
- **Reportes:** márgenes y padding interiores, barras con etiquetas legibles, tabla desplazable, estados del proyecto en español. Exportaciones PDF/XLSX no se tocan.
- **Responsive:** puntos de corte para tablets/móviles y scroll de elementos muy anchos.

## Pruebas y pendientes
- Revisión de sintaxis TSX de los archivos modificados: aprobada.
- Parseo PostCSS de la hoja V4: aprobado.
- 15 pruebas de calendario, tareas y prioridades en Node: aprobadas.
- 6 comprobaciones de recursos y estructura visual: ver `apps/web/tests/premium-v4.test.mjs`.
- **Pendiente:** `npm run typecheck`, `npm run build` y revisión real de pantalla en Windows. El entorno de preparación no consiguió instalar todas las dependencias de npm.

## Guía de aceptación
1. Con un ADMIN QA, verificar identidad exacta en Login y sidebar.
2. Revisar Dashboard al principio y al final de la página, incluyendo indicadores, tarjetas, resúmenes y responsive.
3. Abrir proyecto QA: comprobar que el encabezado y seis pestañas son legibles.
4. En Kanban, alternar En curso/Cerradas/Todas, mover tarjeta autorizada y comprobar persistencia.
5. En Gantt, comprobar líneas de tiempo reales y fechas, cambiar una tarea permitida, recargar.
6. Revisar tarea con subtareas y dependencias; comprobar que título, responsable, formulario y evidencias son visibles.
7. En Reportes, ver estados localizados, barras y tablas sin recortes. Probar exportaciones.
8. Probar a 1440px, 1024px, 768px y 390px o con el modo dispositivo del navegador.

## Política de integración
El instalador V4 detiene la operación si alguno de los archivos cambió desde el ZIP base. Antes de copiar crea respaldo de todos los archivos preexistentes a modificar. No fuerza cambios de otros agentes.
