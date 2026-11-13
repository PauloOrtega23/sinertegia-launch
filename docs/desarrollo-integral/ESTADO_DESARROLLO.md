# Estado del desarrollo integral — Sinertegia Launch

Última actualización: 2026-11-07  
Rama: `feature/clientes-completo-diseno`

## Criterio

- `COMPLETADO`: alcance aprobado implementado y comprobado en backend, web, permisos y pruebas.
- `EN DESARROLLO`: existe un flujo útil, pero falta una regla, integración o verificación necesaria para cerrarlo.
- `PENDIENTE`: no existe todavía un flujo operativo suficiente.
- `BLOQUEADO`: una decisión aprobada o dependencia es imprescindible para continuar sin inventar reglas.

La existencia de código o una compilación correcta no se considera por sí sola una prueba funcional. No se realizó validación visual en navegador durante este bloque.

## Estado reproducible de integración

`scripts/Test-Clients-HttpIntegration.ps1` levanta PostgreSQL 17 con `docker-compose.integration.yml` en `localhost:55532`, base exclusiva `sinertegia_test`, y la API en `127.0.0.1:4010`. El script rechaza URLs distintas, usa secretos y almacenamiento temporales de prueba, aplica `prisma migrate deploy` solo en esa base y detiene el contenedor sin borrar su volumen. No usa credenciales reales ni la base habitual.

Resultado más reciente: **5/5 pruebas HTTP de alto nivel aprobadas**. La suite cubre autenticación y recuperación, Clientes, Proyectos, Tareas/Kanban, Chat REST/WebSocket, Productividad, Agenda, Notificaciones, Usuarios, Solicitudes externas, Reportes y Entregables. Cada prueba elimina selectivamente los identificadores ficticios que creó; no se usa `migrate reset`, seed ni borrado de volúmenes.

## Matriz de los 18 módulos

| ID | Estado | Implementado y comprobado | Pendiente real |
| --- | --- | --- | --- |
| WEB-01 Autenticación interna | EN DESARROLLO | Login, `me`, cookies HttpOnly, refresh rotatorio de un uso, concurrencia, logout/revocación y recuperación de contraseña con token hash de un uso. La recuperación revoca todas las sesiones. | Configurar y probar un proveedor productivo de entrega; pruebas de cookies y recuperación en navegador. |
| WEB-02 Dashboard | EN DESARROLLO | Alcance PORTFOLIO/PERSONAL; tareas, proyectos, solicitudes, reuniones/eventos y actividad reales; estados vacíos y enlaces principales. | Las tendencias históricas requieren datos suficientes; falta revisión visual y de navegación de todas las filas. |
| WEB-03 Clientes | EN DESARROLLO | CRUD, filtros/paginación, contactos, observaciones, proyectos, archivos privados, invitaciones 24 h de un uso, cuenta cliente y aislamiento por `clienteId`; auditoría atómica. | Antiabuso persistente y proveedores productivos de correo/almacenamiento; recuperación de cuenta cliente. |
| WEB-04 Proyectos | EN DESARROLLO | CRUD, filtros, responsable principal obligatorio, permiso de creación, miembros, cambio de responsable, retiro lógico, fechas, archivado y auditoría. | Prueba dedicada de concurrencia en cambio de responsable y revisión visual. |
| WEB-05 Espacio de proyecto | EN DESARROLLO | Resumen, equipo, Kanban, Gantt, accesos a Chat y Reportes en contexto. | Chat y Reportes completos todavía abren sus módulos; falta revisión visual integral de pestañas. |
| WEB-06 Tareas | EN DESARROLLO | Siete estados, responsable opcional único, colaboradores, subtareas, checklist, dependencias acíclicas, comentarios, historial, fechas y evidencias privadas. En copia ChatGPT: pantalla de edición de contenido/fechas/responsable, gestión de colaboradores y dependencias, creación de subtareas. | Validar la edición contra API real, pruebas de navegador; progreso parcial P-01 y efecto de reapertura P-02. |
| WEB-07 Kanban | EN DESARROLLO | Siete columnas; arrastre con ratón, puntero/táctil y teclado; botones accesibles; persistencia y normalización atómica de orden; rollback visual; permisos y prueba HTTP. | Validar gestos táctiles, foco, lector de pantalla y rollback en navegador real. |
| WEB-08 Gantt | EN DESARROLLO | Vista con fechas/dependencias reales y edición de fechas autorizada mediante el contrato existente de Tareas. | Propagación, calendario laboral, hitos y desfases dependen de P-03. |
| WEB-09 Chat interno | EN DESARROLLO | Chat general y por tarea; JWT efímero `INTERNAL_SOCKET`, ACL de salas, persistencia antes de entrega, reconexión, no leídos e idempotencia por `clientMessageId`; cuenta cliente rechazada. | Pruebas de carga y reconexión prolongada; verificación real en múltiples navegadores/dispositivos. |
| WEB-10 Productividad | EN DESARROLLO | Contribuciones inmutables al completar tareas principales; responsable/colaboradores; consultas semana/mes/año y representación en Reportes. | Reapertura P-02; definición P-01 y revisión visual. |
| WEB-11 Solicitudes externas | EN DESARROLLO | Creación/conversación cliente, listado y gestión interna, asignación, estados, aislamiento empresarial, auditoría y notificaciones transaccionales a responsables. | Consumo Android y notificaciones push; Android no fue modificado. |
| WEB-12 Solicitudes internas | BLOQUEADO | Se preservó la separación respecto a Solicitudes externas. | P-08 debe definir campos, estados, autorizaciones y vínculo con Inventario. |
| WEB-13 Reuniones | EN DESARROLLO | Eventos/asistentes existentes se muestran con alcance autorizado en Dashboard y Agenda. | Propuesta, rechazo, alternativa y aceptación cliente requieren estados/transiciones P-06. |
| WEB-14 Entregables | EN DESARROLLO | Alta interna, vínculo opcional a Tarea, versiones inmutables, almacenamiento configurable, carga/descarga autorizada y auditoría; API, Web y prueba HTTP. | Respuesta cliente, corrección y confirmación oficial requieren P-06; visibilidad, retención y análisis de archivos requieren P-07. |
| WEB-15 Inventario | BLOQUEADO | No se creó un modelo con reglas arbitrarias. | P-08 y reglas de unidades, fracciones, signo, reserva y trazabilidad. |
| WEB-16 Agenda | EN DESARROLLO | Agregador autorizado de proyectos, tareas y eventos; filtros, calendario de mes/semana/día, navegación por periodos, vista de lista, agrupación de eventos en horario de México y corrección del último día del rango en API. Nueve pruebas de lógica de fechas superadas en copia de trabajo ChatGPT. | Validación real en navegador, typecheck/build y pruebas HTTP contra PostgreSQL aislado después de integrar los cambios en el entorno local. |
| WEB-17 Reportes | EN DESARROLLO | API y Web con filtros temporal/proyecto, alcance por rol, proyectos, tareas/estados, productividad, solicitudes y vencimientos; PDF/XLSX derivados del mismo conjunto autorizado y verificados por HTTP. | Revisión visual y apertura manual de archivos; no hay series históricas inventadas. |
| WEB-18 Usuarios y permisos | EN DESARROLLO | Listado/alta/edición ADMIN, rol/estado/permiso de proyectos, protección del último ADMIN y revocación de sesiones. | Invitación interna y una matriz más granular requieren aprobación; revisión visual. |

## Cambios Prisma y migraciones

Migraciones incrementales posteriores al esquema inicial:

1. `20261106090000_clientes_completo`: contactos, observaciones, archivos, cuentas e invitaciones cliente.
2. `20261106130000_project_creation_permission`: autorización aditiva para crear proyectos.
3. `20261106150000_task_workflow_foundation`: siete estados públicos, subtareas, colaboradores, checklist, dependencias, historial y orden Kanban.
4. `20261107120000_chat_productivity`: chat persistente, lecturas y contribuciones.
5. `20261107142000_external_request_states`: estados aprobados de Solicitudes sin retirar valores legados.
6. `20261107143000_external_requests`: autor cliente, asignación y conversación.
7. `20261107160000_chat_idempotency`: identificador de mensaje cliente único por conversación/autor.
8. `20261107170000_password_recovery`: tokens hash de recuperación, expiración y uso único.

Son migraciones aditivas/no destructivas. En esta continuación solo se desplegaron automáticamente sobre `sinertegia_test`; no se aplicaron a la base habitual.

## Verificaciones más recientes

- Prisma validate: aprobado.
- Unitarias: **20/20 aprobadas** (Clientes/archivos 9, Proyectos 4, Tareas 4, Dashboard 2, Entregables 1).
- Integración HTTP/WebSocket aislada: **5/5 casos de alto nivel aprobados**.
- Build API (`prisma generate && nest build`): aprobado.
- Typecheck Web: aprobado.
- Build Next.js 16.4.5: aprobado; 25 páginas estáticas/dinámicas generadas y Proxy compilado.
- OpenAPI 0.8.0: válido con Redocly, cero errores y 97 advertencias de calidad históricas/incrementales, principalmente `operationId`, respuestas 4xx y servidor local.
- `git diff --check`: sin errores de espacios; Git solo informa normalización futura LF/CRLF.
- Validación visual: no ejecutada; no se declara aprobada por compilación.

## Decisiones que necesitan aprobación

### P-01 — progreso parcial

- Promedio simple de subtareas: fácil de explicar, pero tareas pequeñas y grandes pesan igual.
- Ponderación manual: refleja esfuerzo, pero exige capturar y validar pesos que sumen 100 %.
- Ponderación por estimación: reutiliza horas/puntos, pero introduce una disciplina de estimación aún no aprobada.

La elección afecta Dashboard, Proyectos, Gantt, Productividad y Reportes.

### P-02 — reapertura de tareas

- Revertir contribuciones: conserva el estado actual, pero reescribe una medición ya registrada.
- Mantener contribución y crear ajuste: preserva trazabilidad, pero añade movimientos compensatorios.
- Prohibir reapertura y crear una nueva tarea: es auditable, pero altera la operación cotidiana.

### P-03 — Gantt

Debe decidirse días naturales o laborables, calendario/feriados, tratamiento de hitos, desfases positivos/negativos y zona horaria. La propagación automática cambia fechas en cascada, por lo que no se habilitó sin estas reglas.

### P-06 — Reuniones y Entregables

- Reuniones: enum y transiciones exactas para propuesta, aceptación, rechazo, contrapropuesta y aceptación final cliente.
- Entregables: distinguir revisión cliente, solicitud de corrección, aprobación cliente y confirmación oficial interna; decidir quién puede retirar o reemplazar una versión.

Sin la máquina de estados, habilitar acciones podría producir estados imposibles o confirmar una contrapropuesta sin el cliente, contrario a AC-13.

### P-07 — archivos

Definir proveedor productivo, límites/tipos por módulo, análisis antivirus, retención/eliminación, cifrado y qué versiones son visibles para cuentas cliente. El adaptador local sirve solo para desarrollo/pruebas.

### P-08 — Solicitudes internas e Inventario

Definir catálogo/unidades/fracciones, reserva frente a descuento inmediato, signo de movimientos, cancelaciones, devoluciones, abastecimiento y roles autorizados. Estas elecciones determinan el modelo y la contabilidad del stock.

## Contratos compartidos

### Para Jedidah

- Revisar antes de promover las ocho migraciones incrementales.
- Nuevas rutas: `PATCH /tasks/:id/kanban`, `POST /chat/socket-token`, `/reports` y exportaciones, `/auth/password/forgot|reset`, y `/deliverables` con versiones/descarga.
- WebSocket namespace `/chat`; eventos cliente `chat:join`, `chat:message`, `chat:read`, `chat:unread`; mensajes se confirman después de persistir.
- PDF/XLSX se construyen desde el mismo DTO autorizado de `ReportsService`.
- Recuperación productiva requiere `PASSWORD_RESET_DELIVERY_MODE=webhook` y proveedor configurado; `testToken` solo existe con `NODE_ENV=test`.

### Para Eliezer / Android

- Android no fue modificado.
- No se exponen Chat, Kanban, Reportes ni Entregables internos a tokens `kind: CLIENT`.
- Continúan disponibles los contratos cliente de Solicitudes con aislamiento por `clienteId`.
- Aún no debe consumir reuniones/entregables porque las transiciones P-06 y visibilidad P-07 no están aprobadas.

## Próximo punto exacto para reanudar

1. Ejecutar revisión manual en navegador de Kanban (ratón/táctil/teclado), Chat con dos sesiones, Reportes PDF/XLSX y Entregables.
2. Añadir pruebas de concurrencia de numeración de versiones y carga/reconexión de WebSocket.
3. Con decisiones aprobadas, implementar P-06/P-07; en paralelo pueden completarse las vistas de calendario de Agenda sin alterar reglas empresariales.

## Revisión complementaria de archivos recibidos — ChatGPT, 2026-11-07

Se recibió una copia ZIP de 239 entradas (aprox. 2.7 MB comprimidos). No incluye `node_modules`, ni el repositorio Git. Esta revisión corresponde a una **copia separada** y sus modificaciones no están aplicadas automáticamente al proyecto de Windows.

- Agenda web: vistas mensual, semanal, diaria y lista con filtros reales, navegación por periodo, accesibilidad básica por enlaces y disposición responsive.
- Agenda API: corrección del límite superior de rango inclusivo (`23:59:59.999 UTC`) para vencimientos y eventos del último día.
- Pruebas nuevas: 9/9 casos unitarios de lógica de calendario y fecha, ejecutados con Node 22.
- Validación sintáctica de los cuatro archivos TypeScript/TSX modificados: sin errores de análisis sintáctico.
- Verificación de build/typecheck completo: **no ejecutada**. La instalación `npm ci` falló por falta de acceso al registro npm (`EAI_AGAIN`); tampoco hay PostgreSQL ni navegador de la aplicación en esta sesión.
- La lista de 20/20 unitarias, 5/5 suites HTTP y compilaciones aprobadas proviene del informe incorporado al ZIP (ejecución anterior de Codex), **no** de una repetición aquí.
- Seguridad de compartición: el ZIP original contiene un archivo `.env.docker` con variables pobladas. Excluirlo de las copias compartidas y no subir secretos a Git.

Los cambios de esta copia se entregan como archivo independiente para integrar y volver a ejecutar `npm run typecheck`, `npm run build` y las pruebas HTTP aisladas en Windows.

## Segundo bloque ChatGPT — edición de tareas y relaciones (2026-11-07)

- Se agregó `/tasks/[id]/edit` con permisos UI separados: contenido (ADMIN/responsable de tarea), planificación (ADMIN/responsable de proyecto), asignación (ADMIN), colaboradores/dependencias (ADMIN/responsable de proyecto). NestJS conserva siempre la validación real.
- El alta de tarea permite `parentId` desde la web para crear subtareas; además el selector de proyectos recorre todas las páginas.
- Nueva validación API contra reasignar como responsable a un colaborador existente. No se crearon migraciones.
- Cinco pruebas nuevas de normalización de contenido, prioridades y fechas: 5/5 aprobadas. Agenda anterior: 9/9 pruebas puras aprobadas; total local 14/14.
- Se comprobó sintaxis TypeScript de los archivos modificados. No fue posible ejecutar typecheck o build completo: instalación npm incompleta, faltan definiciones React/Node; tampoco hubo HTTP ni navegador.
- No se declara WEB-06 COMPLETADO hasta probar en la instalación local y decidir P-01/P-02. No se modificó Android.


## Actualización complementaria: entrega ChatGPT de integración, 2026-11-07

**No sustituye ni acredita como verificadas las pruebas anteriores de Codex.** Esta entrega se trabajó sobre la copia del segundo bloque (`SinertegiaLaunch_SEGUNDA_ENTREGA_CODIGO.zip`), sin modificar Android, hacer commits ni aplicar migraciones.

| Módulo | Avance añadido en esta copia | Estado pendiente |
| --- | --- | --- |
| WEB-02 Dashboard | Proporción real de tareas principales terminadas; reunión confirmada en resumen | Progreso parcial de proyecto P-01 y revisión visual |
| WEB-03 Clientes/identidad cliente | Restablecimiento de contraseña de cuenta cliente, JWT invalidado al cambiar contraseña | Proveedor de correo productivo, pruebas HTTP nuevas |
| WEB-13 Reuniones | Propuesta desde cuenta cliente, respuesta del equipo, alternativa con aceptación expresa de cliente, página interna y agenda | Ratificar P-06, prueba de integración en Windows |
| WEB-14 Entregables | Publicación explícita por versión, feedback cliente, confirmación oficial y UI interna | Ratificar P-06/P-07, pruebas HTTP y navegador |
| API Android | Endpoints tenant-scoped `/client/projects` y `/client/deliverables`, recuperación de sesión | Eliezer debe consumirlos; no hay código Android modificado |

Nuevas migraciones **no aplicadas**: `20261107180000_client_meetings`, `20261107183000_client_deliverable_feedback`, `20261107190000_client_password_recovery`. OpenAPI 0.9.0. Pruebas puras verificadas aquí: **18/18** (7 calendario web + 5 formularios tarea web + 2 rangos API + 4 reuniones/entregables); se verificó también sintaxis TypeScript, pero **no** se pudieron instalar dependencias, hacer builds completos, validar Prisma en base real, ejecutar nueva suite HTTP ni validar navegador.

**Siguiente paso obligatorio:** seguir `docs/desarrollo-integral/GUIA_PRUEBAS_WINDOWS.md` con base `sinertegia_test` y revisar las migraciones con Jedidah antes de aplicarlas a otros entornos. Persisten WEB-12 y WEB-15 BLOQUEADOS por P-08, WEB-08 parcial P-03, y decisiones P-01, P-02, P-06 y P-07.
