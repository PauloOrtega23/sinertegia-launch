# 03 Requerimientos Paulo Web

Especificación de implementación — Web

Requerimientos, interfaces, permisos, flujos y aceptación

| Documento | REQ-WEB-01 |
| --- | --- |
| Responsable / destinatario | Paulo · apps/web (y correcciones coordinadas en apps/api) |
| Versión | 1.0 — 5 de noviembre de 2026 |
| Estado | Especificación de alcance aprobada; verificación del código y decisiones residuales pendientes |

## 1. Objetivo de la implementación

Desarrollar la web interna de Sinertegia como centro de administración y organización de una empresa de marketing. La web no permite login de clientes externos; sus operaciones necesitan autenticación de ADMIN o INTEGRANTE y autorización por módulo.

NOTA DE ALCANCE Estado: requerimiento aprobado por el equipo académico. No se ha auditado el repositorio privado en vivo para acreditar qué funcionalidades están implementadas actualmente.

## 2. Referencias de colaboración

Rama principal de desarrollo del integrante: feature/web-paulo. Todo cambio se publica primero en la rama propia, aunque incluya archivos de otro módulo. Se requiere coordinación y revisión cruzada al modificar contratos, Prisma, autenticación o cualquier función consumida por otra aplicación.

## 3. Catálogo completo de módulos

| ID | Módulo | Obligación funcional |
| --- | --- | --- |
| WEB-01 | Autenticación interna | Inicio/cierre de sesión y recuperación mediante enlace por correo; rutas privadas y mensajes de error. |
| WEB-02 | Dashboard | Indicadores de proyectos, tareas, solicitudes y notificaciones visibles según permisos. |
| WEB-03 | Clientes | Altas, edición, contactos, observaciones, historial de proyectos, adjuntos e invitaciones. |
| WEB-04 | Proyectos | Alta por usuario autorizado, un responsable principal, fechas, estado y asociación a empresa cliente. |
| WEB-05 | Espacio de proyecto | Desde listado de proyectos se abre un panel con pestañas Kanban, Gantt, chat y reportes. |
| WEB-06 | Tareas | Título, descripción, prioridad, estados, fechas, responsable, colaboradores, subtareas, checklist, dependencias y adjuntos. |
| WEB-07 | Kanban | Tarjetas con título, responsable, prioridad y estado. Mover estado y ordenar según autorización; persistir movimientos. |
| WEB-08 | Gantt | Cronograma arrastrable con reajuste automático de dependencias, bloqueo de ciclos y de movimientos fuera del plazo. |
| WEB-09 | Chat interno | Chat general y uno por tarea; mensajes de texto en tiempo real y contadores de no leídos. |
| WEB-10 | Productividad | Conteo de tareas principales completadas, atribuido al responsable y colaboradores vigentes al completar; filtros semana/mes/año. |
| WEB-11 | Solicitudes externas | Atención de preguntas y peticiones de clientes: asignación administrativa, estado, fecha de actualización y comentarios. |
| WEB-12 | Solicitudes internas | Módulo independiente para registro y seguimiento de abastecimiento interno. |
| WEB-13 | Reuniones | Aceptar, rechazar o proponer alternativa a reuniones virtuales; seguimiento hasta aceptación del cliente. |
| WEB-14 | Entregables | Publicar versiones, consultar aprobaciones/peticiones de corrección y confirmar decisión final. |
| WEB-15 | Inventario | Catálogo y existencias: nombre, descripción, cantidad disponible y unidad. |
| WEB-16 | Agenda | Calendario de vencimientos de proyectos y tareas; vista separada de reuniones. |
| WEB-17 | Reportes | Gráficos, indicadores, filtros y exportaciones PDF/Excel respetando permisos. |
| WEB-18 | Usuarios y permisos | Gestión de internos, autorización para crear proyectos, invitaciones y control de acceso. |

## 4. Pantallas y estructura de navegación

| Pantalla | Interacciones indispensables | Visibilidad |
| --- | --- | --- |
| Acceso | Formulario, sesión, error, recuperación por enlace | Invitados internos |
| Dashboard | Resumen, enlaces a proyectos/tareas/solicitudes, avisos | Internos |
| Clientes | Listar, crear, editar, ver historial, contactos, adjuntos, invitar | Según permiso administrativo |
| Proyectos | Listar, filtrar, crear si autorizado, abrir panel de proyecto | Internos autorizados |
| Panel de proyecto | Pestañas Kanban, Gantt, chat y reportes; estado compartido | Integrantes del proyecto según permisos |
| Tarea | Campos, asignación, colaboradores, subtareas, checklist, evidencias, comentarios | Responsable/colaboradores/admin por acción |
| Chat general | Conversación en tiempo real, no leídos | Todos los internos activos |
| Atención de solicitudes | Asignar por admin, cambiar estado, responder, consultar última actualización | Personal autorizado |
| Reuniones | Aceptar, rechazar, proponer hora alternativa, enlace de reunión | Personal autorizado |
| Entregables | Crear versión, publicar, ver respuestas, confirmar decisión | ADMIN o responsable principal para confirmación |
| Inventario | Crear/editar artículos y existencias | Personal autorizado |
| Productividad/reportes | Filtrar, ver indicadores, exportar PDF/Excel | ADMIN y responsables de proyectos para productividad |

## 5. Detalle de Kanban, Gantt y colaboración

- Kanban: siete estados, tarjeta con título/responsable/prioridad/estado; mover una tarjeta cambia su estado para usuarios autorizados. Orden dentro de columna editable por ADMIN/responsable principal.
- Gantt: representar inicio/fin y dependencias; arrastrar modifica fechas cuando el actor está autorizado. API recalcula dependientes; si una fecha excede límite del proyecto, mostrar rechazo y revertir movimiento.
- Evitar dependencias circulares. Errores visibles, restauración coherente del UI si la operación remota falla y recarga de datos tras confirmación.
- Subtareas: cada tarea principal aporta avance parcial por subtareas. Solo completarla si todas sus subtareas requeridas están completas. Canceladas excluidas del progreso del proyecto.
- Colaboradores: solo consultan, comentan y administran sus propios elementos de checklist. Responsabilidad principal individual por tarea.
- Chat de tarea: acceso a responsable y colaboradores; ADMIN también puede supervisar. Chat general: todos los internos activos. Texto y nuevos mensajes en tiempo real con contador.
- Productividad: cada tarea completada se atribuye al responsable y a los colaboradores de ese instante; filtros de semana/mes/año; evitar sumar contribuciones individuales como total empresarial.
## 6. Formularios y validaciones

| Formulario | Campos o decisiones aprobadas | Validación mínima |
| --- | --- | --- |
| Cliente | Datos generales, contacto(s), observaciones; historial de proyectos | Evitar asociar datos/archivos a empresa equivocada; campos exactos a revisar en Prisma. |
| Proyecto | Cliente, un responsable principal, estado, fechas | No guardar si no hay responsable principal. |
| Tarea | Título, responsable opcional, prioridad, estado, fechas, subtareas, colaboradores | Prohibir segundo responsable; verificar autorizaciones y subtareas incompletas. |
| Solicitud cliente | Personal gestiona solicitudes con asunto, descripción, proyecto | ADMIN asigna integrante; estado pendiente/en proceso/atendida/cancelada. |
| Inventario | Nombre, descripción, cantidad disponible, unidad | No almacenar cantidades inválidas; norma exacta de signo/fracción pendiente. |
| Reunión | Fecha/hora propuesta, respuesta o alternativa, enlace virtual | No confirmar alternativa sin aceptación en Android. |
| Entregable | Versión, contenido autorizado, fecha y responsable | Conservar todas las versiones; responder corrección sin tarea automática. |

## 7. Integración y responsabilidades transversales

Las funciones que necesiten ajustes en apps/api se pueden desarrollar desde feature/web-paulo si son coordinadas con Jedidah. Actualizar contracts/openapi.yaml y los DTO necesarios. Android consume solo los resúmenes y entregables autorizados; jamás exponer chats ni tareas internas en endpoints cliente.

## Criterios de aceptación relacionados

| ID | Validación |
| --- | --- |
| AC-01 | No se crea un proyecto sin responsable principal. Un integrante sin autorización no puede crearlo. |
| AC-02 | No se almacena más de un responsable de tarea; asignación opcional admitida. |
| AC-03 | Cambiar estado en Kanban persiste y se refleja tras recarga; solo lo hacen usuarios autorizados. |
| AC-04 | Gantt reajusta fechas de dependientes; rechaza ciclos y modificaciones que excedan el fin de proyecto. |
| AC-05 | Una tarea con subtareas incompletas no puede pasar a completada. |
| AC-07 | Colaborador administra su propio checklist pero no edita el de otro ni reasigna la tarea. |
| AC-08 | Chat general funciona en tiempo real; chat de tarea bloquea usuarios no participantes, salvo ADMIN. |
| AC-09 | Reportes semanales/mensuales/anuales atribuyen la tarea a la membresía vigente al completar y no inflan totales globales. |
| AC-12 | Solicitud creada en Android aparece en web; asignación y cambio de estado se reflejan en Android. |
| AC-13 | Contrapropuesta de reunión no se confirma hasta aceptación del cliente en Android. |
| AC-14 | Respuesta de cliente a entregable queda registrada; solo ADMIN o responsable del proyecto confirma aprobación. |
| AC-15 | Se conserva historial de versiones de entregables con responsable y fecha. |
| AC-18 | Los datos y filtros de reportes se mantienen coherentes al exportar PDF/Excel. |
| AC-19 | El inventario conserva nombre, descripción, cantidad y unidad y no admite cantidades inválidas según regla acordada. |
| AC-20 | API, web y Android superan las pruebas de flujos completos, permisos, errores y sesión. |

## Evidencias y definición de terminado

- Implementación funcional persistida y validada en API; no basta con una maqueta o datos estáticos.
- Pruebas de los casos correctos, inválidos, permisos insuficientes y error de red/servidor según su ámbito.
- Casos de integración aplicables superados con datos de prueba de al menos dos empresas cliente.
- Contratos, migraciones y documentación ajustados al código real; ningún secreto versionado.
- Pull Request a main desde la rama propia, con descripción, resultados de prueba y revisión pertinente.
## Decisiones pendientes específicas

- Diseño final de componentes (medidas, paleta exacta, estados vacíos, responsividad), manteniendo estilo corporativo claro y minimalista.
- Campos completos de clientes/proyectos/tareas y filtros particulares; confirmar esquema.
- Casos límite de Gantt (calendario laboral, desfases, hitos) y progreso parcial.
- Proveedores de archivos, exportación PDF/Excel y servicio de correo a configurar.
