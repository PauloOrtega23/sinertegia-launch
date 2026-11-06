# 01 Especificacion Maestra Sinertegia Launch

Especificación maestra funcional y técnica

Sinertegia Launch · Sistema para una empresa de marketing

| Documento | ESP-MAESTRA-01 |
| --- | --- |
| Responsable / destinatario | Equipo completo: Paulo, Jedidah y Eliezer |
| Versión | 1.0 — 5 de noviembre de 2026 |
| Estado | Especificación de alcance aprobada; verificación del código y decisiones residuales pendientes |

## 1. Propósito y alcance

El sistema propuesto es una solución académica de gestión para una agencia de marketing. Contará con una aplicación web para personal interno y una aplicación Android para clientes invitados, comunicadas por una API única y una base de datos PostgreSQL. El enfoque principal es gestionar clientes, proyectos y tareas; incluye solicitudes, reuniones, entregables, inventario básico, chat y reportes.

La empresa real se utiliza como referencia académica. Estos requisitos expresan decisiones del proyecto estudiantil y no deben interpretarse como acuerdos comerciales, contratos o validaciones obtenidas de la empresa.

NOTA DE ALCANCE Seis rondas de decisiones del usuario, consolidadas al 05/11/2026. Requisitos aprobados ≠ funcionalidades ya implementadas. El repositorio privado no pudo auditarse en vivo para esta versión.

## 2. Arquitectura y división de funciones

| Componente | Usuarios | Responsabilidad |
| --- | --- | --- |
| Web / Next.js | ADMIN e INTEGRANTE | Administración interna de clientes, proyectos, tareas, Kanban, Gantt, chats, reportes, reuniones, inventario y solicitudes. |
| API / NestJS + Prisma | Web y Android | Identidad, permisos, CRUD, reglas de negocio, cálculo de avance, notificaciones, chat en tiempo real y acceso a datos. |
| Android / Kotlin + Compose | Cuentas cliente por invitación | Consulta limitada de proyectos, entregables, solicitudes, reuniones, notificaciones y cuenta. |
| PostgreSQL | API | Persistencia compartida: usuarios, clientes, proyectos, tareas, historial, mensajes, solicitudes y entregables. |

La web puede administrar un proyecto mientras Android consulta su estado publicado. Compartir información no implica duplicar operaciones: la API separa los permisos por actor y la aplicación cliente solo recibe una proyección autorizada.

## 3. Reglas de negocio aprobadas

| ID | Regla aprobada |
| --- | --- |
| RN-01 | Los usuarios internos tienen rol ADMIN o INTEGRANTE; autorizaciones adicionales permiten crear proyectos. |
| RN-02 | Los clientes no entran en la web interna y sí pueden entrar a Android solo con cuenta invitada y activada. |
| RN-03 | Cada empresa cliente puede tener varias cuentas con iguales permisos sobre sus proyectos. |
| RN-04 | Cada proyecto tiene exactamente un responsable principal. |
| RN-05 | Cada tarea tiene como máximo un responsable y puede no estar asignada al crearse. |
| RN-06 | Una tarea admite múltiples colaboradores, pero estos no sustituyen al responsable. |
| RN-07 | Administrador y responsable principal de proyecto pueden modificar orden y fechas; administrador, responsable de tarea y responsable de proyecto pueden cambiar estado. |
| RN-08 | El contenido de tareas puede editarse por administrador y responsable de la tarea; colaboradores consultan, comentan y administran solo sus propios elementos de checklist. |
| RN-09 | Las transiciones entre los siete estados de tareas son libres para usuarios autorizados, salvo las restricciones explícitas de validación. |
| RN-10 | No se completa una tarea principal con subtareas incompletas. |
| RN-11 | Las tareas canceladas no forman parte del denominador del avance del proyecto; las subtareas contribuyen al porcentaje parcial de su tarea principal. |
| RN-12 | El cronograma reajusta automáticamente dependientes, bloquea ciclos y no permite mover tareas más allá del límite temporal del proyecto. |
| RN-13 | Los chats son de texto: general para todos los internos; por tarea para responsables y colaboradores, con supervisión de ADMIN. |
| RN-14 | La productividad individual cuenta tareas completadas atribuidas al responsable y colaboradores asignados al momento de completar, filtrable por semana, mes y año. |
| RN-15 | Android enseña proyectos de la propia empresa y avances agregados, sin detallar tareas internas. |
| RN-16 | Invitaciones de 24 horas mediante enlace y código; responsables pueden proponer contactos de otras empresas, pero ADMIN valida nuevas vinculaciones. |
| RN-17 | El integrante que invita ve solo datos mínimos de contactos ajenos, nunca proyectos de otra empresa. |
| RN-18 | Al finalizar todos los proyectos, cuentas de empresa cliente pasan a consulta limitada de historial y entregables hasta que ADMIN confirme desactivación. |
| RN-19 | Cualquier cuenta habilitada de una empresa puede responder a un entregable; ADMIN o responsable principal confirma la aprobación oficial. |
| RN-20 | Las versiones de entregables preservan fecha y responsable; solicitar correcciones no genera automáticamente una tarea. |
| RN-21 | Las solicitudes de clientes y el abastecimiento interno son módulos separados. |
| RN-22 | Un cliente propone horario de reunión virtual; si el personal presenta alternativa, debe aceptarla desde Android. |
| RN-23 | Los archivos se protegen según permisos del módulo de origen; no se autorizan por URL pública sin control de acceso. |
| RN-24 | Las aplicaciones necesitan Internet para consumir una API desplegada; Android se distribuye como APK. |

## 4. Estados de negocio

| Objeto | Estados / comportamiento | Observaciones |
| --- | --- | --- |
| Proyecto | Pendiente · En progreso · Pausado · Finalizado · Cancelado | Acciones y estados previstos en web; regla exacta de cierre pendiente de detallar. |
| Tarea | Pendiente · Asignada · En proceso · Pausada · En revisión · Completada · Cancelada | Transiciones libres entre estados para usuarios autorizados, con bloqueo de finalizar si subtareas incompletas. |
| Solicitud cliente | Pendiente · En proceso · Atendida · Cancelada | Se registra fecha de última actualización; asignación decide administrador. |
| Entregable | Estados definitivos pendientes | Respuesta del cliente seguida de confirmación administrativa/responsable de proyecto. |
| Reunión | Estados definitivos pendientes | Alternativa de horario requiere aceptación explícita del cliente. |

## 5. Requerimientos funcionales web

| ID | Módulo | Comportamiento |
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

## 6. Requerimientos funcionales API

| ID | Servicio | Comportamiento |
| --- | --- | --- |
| API-01 | Identidad interna | Sesiones del personal, roles ADMIN/INTEGRANTE y recuperación por correo. |
| API-02 | Identidad cliente | Cuenta por contacto, invitaciones enlace+código 24 horas, validación de vinculación, sesión Android y recuperación. |
| API-03 | Clientes/contactos | CRUD administrativo de empresas, contactos, vínculos y visibilidad por empresa. |
| API-04 | Proyectos | CRUD, responsable principal obligatorio, estados, historial y resumen público autorizado. |
| API-05 | Tareas | CRUD, 7 estados, único responsable opcional, múltiples colaboradores, subtareas, checklist y permisos. |
| API-06 | Kanban/Gantt | Estados/orden/fechas, dependencias acíclicas, propagación de fechas y restricciones de plazo. |
| API-07 | Chat | Persistencia, autorización, contadores y entrega en tiempo real para mensajes internos. |
| API-08 | Productividad | Atribución por membresía al finalizar; agregado semanal/mensual/anual, sin duplicación del total corporativo. |
| API-09 | Solicitudes | Procesos separados de clientes y abastecimiento; estados y comentarios por solicitud. |
| API-10 | Reuniones | Fechas propuestas, contrapropuestas y aceptación explícita desde Android. |
| API-11 | Entregables | Versionado con fecha/responsable, respuestas cliente y confirmación interna. |
| API-12 | Inventario | Artículos con nombre, descripción, cantidad disponible y unidad; validaciones y persistencia. |
| API-13 | Notificaciones | Registros de notificación y marcas de lectura para internos y clientes. |
| API-14 | Informes | Consultas agregadas para reportes y porcentajes; protección por permisos. |
| API-15 | Protección | Validación de acceso por módulo, acceso entre empresas, archivos, auditoría de invitaciones y decisiones sensibles. |

## 7. Requerimientos funcionales Android

| ID | Módulo | Comportamiento |
| --- | --- | --- |
| AND-01 | Activación | Ingreso por invitación y código de 24 horas; activación de cuenta, manejo de vencimiento y error. |
| AND-02 | Sesión | Inicio y cierre de sesión, almacenamiento seguro de credenciales de sesión y recuperación por enlace temporal. |
| AND-03 | Inicio | Resumen de proyectos de la empresa, avisos y accesos a procesos propios. |
| AND-04 | Mis proyectos | Listado filtrado exclusivamente por empresa vinculada. |
| AND-05 | Detalle de proyecto | Nombre, descripción, estado y porcentaje; no presentar tareas internas, colaboradores ni chat. |
| AND-06 | Entregables | Consulta de entregable y versiones visibles; aprobación o solicitud de corrección por cuenta autorizada. |
| AND-07 | Solicitudes | Creación con asunto, descripción y proyecto relacionado; acceso restringido a la empresa. |
| AND-08 | Seguimiento de solicitudes | Consultar estado entre pendiente, en proceso, atendida, cancelada y última actualización. |
| AND-09 | Comentarios | Registrar y consultar comentarios asociados a solicitudes propias. |
| AND-10 | Reuniones | Proponer fecha/hora virtual; consultar aceptación/rechazo/alternativa y aceptar alternativa. |
| AND-11 | Notificaciones | Bandeja interna de notificaciones con lectura y contador. |
| AND-12 | Privacidad | Manejo de errores de red, expiración de sesión y protección de información entre empresas. |

## 8. Matriz de operaciones entre aplicaciones

| Proceso | Web — personal | API — control | Android — cliente |
| --- | --- | --- | --- |
| Clientes/invitaciones | Gestiona empresa/contactos y propone invitaciones | Valida pertenencia, emite token+código con 24 h y audita | Activa invitación y recupera sesión |
| Proyectos | Crea, configura, actualiza y reporta | Protege responsables y calcula avance | Consulta resumen de su empresa |
| Tareas | Crea, reasigna, mueve y gestiona grupos/chat | Valida permisos, dependencias y progreso | Solo consulta indicador agregado del proyecto |
| Entregables | Publica versiones y confirma aprobación | Versiona, conserva respuestas y permisos | Aprueba o solicita correcciones |
| Solicitudes | Asigna y atiende; mantiene abastecimiento aparte | Aísla solicitudes propias y registra estados | Registra, comenta y consulta estado |
| Reuniones | Acepta, rechaza o contrapropone | Garantiza aceptación de contrapropuesta | Propone fecha/hora y acepta alternativa |
| Chats internos | Chat general y chats por tarea | Persiste/distribuye mensajes y aplica ACL | No participa |
| Inventario | Administra catálogo y existencias | Persiste y valida operaciones | No accede |
| Reportes | Ve métricas y exporta PDF/Excel | Agrega datos y aplica permisos | No accede |

## 9. Pantallas y navegación aprobadas

### 9.1 Web administrativa

Inicio de sesión; Dashboard; Clientes; listado de Proyectos; panel de proyecto con pestañas Kanban, Gantt, chat y reportes; detalle de Tarea; chat general; solicitudes externas; solicitudes internas; reuniones; entregables; inventario; agenda; productividad; usuarios y permisos. El acceso a panel de proyecto comienza desde su listado.

Tarjeta Kanban: título, responsable, prioridad y estado. La disposición final debe ser corporativa, clara y minimalista. Las pestañas muestran vistas coherentes de un mismo estado persistido; ningún cambio dependerá únicamente del navegador.

### 9.2 Android para clientes

Activación, inicio/recuperación de sesión, Inicio, Proyectos, Reuniones y Solicitudes en la barra inferior. Entregables se consultan desde contexto de proyecto; notificaciones mediante acceso identificable y cuenta desde un área secundaria. Proyecto muestra nombre, descripción, estado y porcentaje, sin tareas internas.

## 10. Flujos entre aplicaciones

1. Invitación: Web selecciona contacto → API verifica permisos y vínculo con empresa → genera invitación 24 h (enlace + código) → Android activa y autentica → acceso solo a su empresa.
1. Avance: Web modifica estado/subtareas → API valida, persiste y recalcula agregado → Android consulta porcentaje autorizado.
1. Solicitud: Android crea asunto + descripción + proyecto asociado → API persiste → Web asigna responsable y actualiza estado → Android consulta resultado y comenta.
1. Reunión: Android propone fecha y hora virtual → Web acepta/rechaza/contrapropone → Android acepta expresamente la alternativa antes de confirmarse.
1. Entregable: Web publica versión → Android aprueba o pide corrección → API registra identidad y fecha → Web revisa y ADMIN/responsable de proyecto confirma la aprobación oficial.
1. Chat: integrante autorizado publica texto → API persiste y distribuye en tiempo real → integrantes habilitados lo reciben; se actualiza contador de no leídos.
1. Planificación: usuario autorizado mueve tarea Kanban/Gantt → API verifica permisos, dependencias y fecha límite → guarda de forma atómica → vistas reflejan nuevo estado.
## 11. Definición de progreso y productividad

Aprobado: todas las tareas principales no canceladas cuentan con igual peso para el proyecto. Si tienen subtareas, su cumplimiento produce avance parcial de la tarea principal; las subtareas no se suman como tareas principales independientes. Una tarea con subtareas pendientes no puede marcarse completada.

Propuesta técnica pendiente de ratificación: avance proyecto = suma de fracciones de avance de tareas principales no canceladas / cantidad de tareas principales no canceladas × 100. La fracción de una tarea con subtareas podría ser completadas / total de subtareas válidas; una tarea sin subtareas tendría 0 o 1 según su finalización. Quedan por aprobar casos sin tareas, subtareas canceladas, pesos de checklists y redondeo.

Productividad aprobada: se registra una contribución por tarea principal completada para cada persona que figure como responsable o colaborador en el instante de la finalización. Si cambian participantes antes de completarse, se atribuye al conjunto final. Los reportes permiten filtros semanales, mensuales y anuales; no se suman contribuciones personales para presentar un total de tareas de la empresa.

## 12. Seguridad y datos

- API es la fuente de autorización: web/Android no bastan para proteger información confidencial.
- Las cuentas de clientes pertenecen a una empresa concreta; el backend bloquea cualquier intento de obtener proyectos, solicitudes, archivos o entregables de otra empresa.
- Los nuevos contactos de empresa ajena que proponga un responsable requieren validación administrativa de pertenencia. Al invitar, solo se muestran datos mínimos del contacto.
- Chats internos de tarea: responsable y colaboradores; ADMIN puede supervisarlos. El chat general se limita a usuarios internos activos.
- Invitaciones de 24 horas y restablecimientos por correo deben aplicar caducidad, uso único y controles contra abuso (criterios técnicos de seguridad a concretar).
- Los archivos heredan permisos del módulo de negocio al que pertenecen. Evitar URLs públicas permanentes no autorizadas.
- Separar credenciales y datos personales de archivos versionados. Variables de entorno locales no se publican en Git.
## 13. Criterios de aceptación iniciales

| ID | Ámbito | Prueba verificable |
| --- | --- | --- |
| AC-01 | API/Web | No se crea un proyecto sin responsable principal. Un integrante sin autorización no puede crearlo. |
| AC-02 | API/Web | No se almacena más de un responsable de tarea; asignación opcional admitida. |
| AC-03 | Web/API | Cambiar estado en Kanban persiste y se refleja tras recarga; solo lo hacen usuarios autorizados. |
| AC-04 | Web/API | Gantt reajusta fechas de dependientes; rechaza ciclos y modificaciones que excedan el fin de proyecto. |
| AC-05 | Web/API | Una tarea con subtareas incompletas no puede pasar a completada. |
| AC-06 | API/Android | El avance parcial por subtareas se calcula sin sumar subtareas como tareas principales; tareas canceladas se excluyen. |
| AC-07 | Web/API | Colaborador administra su propio checklist pero no edita el de otro ni reasigna la tarea. |
| AC-08 | Web/API | Chat general funciona en tiempo real; chat de tarea bloquea usuarios no participantes, salvo ADMIN. |
| AC-09 | Web/API | Reportes semanales/mensuales/anuales atribuyen la tarea a la membresía vigente al completar y no inflan totales globales. |
| AC-10 | API/Android | Invitación vencida o utilizada rechazada; nuevas vinculaciones a otra empresa necesitan validación administrativa. |
| AC-11 | API/Android | Un cliente no puede consultar proyectos ni adjuntos de otra empresa manipulando parámetros o identificadores. |
| AC-12 | Web/Android/API | Solicitud creada en Android aparece en web; asignación y cambio de estado se reflejan en Android. |
| AC-13 | Web/Android/API | Contrapropuesta de reunión no se confirma hasta aceptación del cliente en Android. |
| AC-14 | Web/Android/API | Respuesta de cliente a entregable queda registrada; solo ADMIN o responsable del proyecto confirma aprobación. |
| AC-15 | API/Web | Se conserva historial de versiones de entregables con responsable y fecha. |
| AC-16 | Web/API | Restablecimiento de contraseña interna usa enlace temporal y no revela existencia de cuentas por respuesta pública. |
| AC-17 | Android/API | Recuperación de cuenta cliente usa enlace temporal enviado a correo registrado. |
| AC-18 | Web/API | Los datos y filtros de reportes se mantienen coherentes al exportar PDF/Excel. |
| AC-19 | Web/API | El inventario conserva nombre, descripción, cantidad y unidad y no admite cantidades inválidas según regla acordada. |
| AC-20 | Integración | API, web y Android superan las pruebas de flujos completos, permisos, errores y sesión. |

## 14. Decisiones residuales y auditoría pendiente

| ID | Pendiente | Trabajo para cierre |
| --- | --- | --- |
| P-01 | Fórmula exacta del avance parcial | Aprobar cómo computar tarea sin subtareas, subtareas canceladas, denominador vacío y redondeo. No inventar una fórmula definitiva. |
| P-02 | Casos límite de estados | Determinar quién pasa tarea desde completada a otro estado, qué ocurre con métricas históricas y cómo se auditán cambios. |
| P-03 | Alcance temporal Gantt | Fijar si existen duraciones laborales, fines de semana, hitos sin duración, dependencias con desfase y zona horaria. |
| P-04 | Campos complementarios | Definir DTO finales de clientes, proyecto, tareas, reuniones, entregables y solicitudes, sin asumir campos del esquema actual. |
| P-05 | Invitaciones existentes | Definir tratamiento de contacto ya registrado, reenvío, intentos de código, vencimiento, colisión y revocación. |
| P-06 | Estados de entregables y reuniones | Definir enumeraciones y transiciones exactas; las operaciones de aprobación y contrapropuesta sí están definidas. |
| P-07 | Reglas de archivos | Tamaño, tipos, proveedor de almacenamiento, retención, análisis de seguridad y compartición cliente. |
| P-08 | Abastecimiento interno | Definir campos, estados, relación con inventario y autorizaciones. |
| P-09 | Hosting y producción | Elegir proveedores web/API/PostgreSQL/archivos, dominio, correo transaccional, backups y HTTPS. |
| P-10 | Contrato OpenAPI | Auditar endpoints y DTO existentes; fijar versiones y ejemplos; no asumir que todos ya existen. |
| P-11 | Android proyecto | Confirmar package name, Gradle, minSdk, mecanismo de distribución APK y estado del proyecto inicial. |
| P-12 | Gobierno GitHub | Confirmar invitación a Jedidah y protección efectiva de main; la política de aprobación coordinada no equivale a una restricción técnica. |
| P-13 | Auditoría de código | Comparar requisitos con Prisma, migraciones, controladores NestJS, rutas web y proyecto Android, antes de marcar implementado. |

## 15. Estado conocido del repositorio (no auditoría actual)

| Componente | Evidencia reportada previamente | Verificación pendiente |
| --- | --- | --- |
| GitHub | PR #1 integrado en main (merge 8e7226e); ramas remotas web/api/android coinciden con main según comandos enviados. | Revisar acceso efectivo de Jedidah, reglas de protección, estado más reciente de ramas y nuevos commits. |
| PostgreSQL | PostgreSQL 17 en Docker; mapeo local 5433→5432; migración inicial aplicada. | Comparar schema.prisma, migraciones y seed con nuevas funciones. |
| API | NestJS ejecutó /api/v1/health y autenticación interna; login y auth/me probados localmente. | Auditar endpoints y contratos para cuentas de cliente, chats, Gantt, entregables y notificaciones. |
| Web | Next.js inicia; login/dashboard y navegación de Clientes/Proyectos/Tareas probados. | Validar CRUD, permisos, formularios, panel de proyecto y nuevos módulos. |
| Lanzador | INICIAR_SINERTEGIA.bat y scripts/Start-Sinertegia.ps1 probados en equipo principal. | Validar en otros equipos y Documentar dependencias/errores. |
| Android | Repositorio incluye apps/android como estructura preliminar según conversaciones. | Confirmar proyecto Android Studio/Gradle compilable y rutas reales de código. |

NOTA DE ALCANCE Los estados de repositorio se basan en pruebas y salidas aportadas durante la conversación, no en acceso de lectura actual al GitHub privado. Se requiere inventario técnico antes de marcar requerimientos como Implementado.

## 16. Entregables y criterio de “terminado”

Cada funcionalidad se considera terminada cuando: (1) el código está en la rama responsable y tiene pruebas verificables; (2) las reglas del backend y seguridad están implementadas; (3) existe evidencia de pruebas de API e interfaz, y de integración si intervienen ambas aplicaciones; (4) el contrato se actualizó cuando se cambió; (5) un Pull Request revisado llegó a main; (6) no quedan errores bloqueantes.

Entregables finales: código y migraciones reproducibles; OpenAPI actualizado; APK instalable; web y API accesibles en Internet con base de datos; procedimientos de instalación local; casos de prueba y evidencias; un manual técnico y una especificación de implementación por integrante. Se preservan los secretos fuera del repositorio.
