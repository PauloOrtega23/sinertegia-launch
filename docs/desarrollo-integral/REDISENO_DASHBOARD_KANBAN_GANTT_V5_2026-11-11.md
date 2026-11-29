# Sinertegia Launch — Refinamiento Premium V5

## Motivo

Revisión visual del 11 de noviembre de 2026: la captura real del Dashboard mostraba una tarjeta pequeña de progreso junto a un panel de estados considerablemente más alto. El espacio desocupado entre la tarjeta y la siguiente sección era un problema de composición, no de altura de página. El usuario también solicitó mejorar la presentación visual del Kanban y el Gantt.

## Cambios implementados

### Dashboard
- Separamos avance general y distribución personal en dos tarjetas de altura comparable.
- Los cuatro indicadores operativos, antes incrustados bajo el gráfico derecho, ahora están en una franja de tarjetas compactas con enlaces.
- Se conserva la lógica de conteo: no hay datos simulados, no se calcula progreso parcial de subtareas sin resolver P-01 y las métricas utilizan los permisos y los datos existentes.
- Diseño responsive 2 columnas / 1 columna, KPIs 4 / 2 columnas según ancho.

### Kanban
- Tarjetas con fondo marfil y separación legible, columnas de altura mínima reducida y resumen de estados.
- Un selector explícito «Mover a» permite elegir cualquiera de los siete estados autorizados; mantiene arrastrar y soltar, flechas y movimiento por teclado.
- Tareas y subtareas se diferencian con etiquetas y se muestran los vencimientos si están disponibles.
- Se conserva el endpoint `/api/kanban/[taskId]` con su validación de permisos.

### Gantt
- Tres contadores reales de tareas programadas, sin fechas y con dependencias.
- Línea de tiempo más legible, fechas visibles, barras según fechas reales y línea de «hoy» si cae dentro del rango.
- Las dependencias incluyen enlaces a tareas relacionadas; la edición de fechas se muestra al expandir «Editar fechas» para evitar una columna saturada.
- Las tareas sin fechas se agrupan en una lista clara, sin inventarles duraciones.
- No se cambia la lógica de propagación de dependencias ni las reglas P-03 todavía sin definir.

## Seguridad y datos

Solo se modifica la Web (4 archivos existentes y 3 nuevos). No hay cambios de API, migraciones, Prisma, Android, archivos `.env`, Git ni base de datos. El instalador exige que los archivos existentes coincidan con los hashes de la V4 antes de copiarlos; efectúa respaldo verificable.

## Validación pendiente

La suite local de Node y el parseo TSX/CSS se realizaron en el entorno de edición, pero el build completo de Next.js y la comprobación visual en navegador con datos QA deben realizarse en Windows. Ejecutar `VALIDAR_WEB_V5.bat` y comprobar Dashboard, Kanban y Gantt en vistas de 1366 px y 1920 px y móvil. Si se observa un corte de texto o error de permisos, documentarlo y no considerar cerrada la ronda.
