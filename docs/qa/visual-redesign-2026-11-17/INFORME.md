# Validación visual final — rediseño aprobado

Fecha: 2026-11-17
Rama observada: `integracion/pruebas-android-api-20261113_181838`

## Entorno de validación

- Chromium de Playwright en modo headless y contexto aislado.
- Web local aislada en `localhost:3010` y API local aislada en `localhost:4010`.
- PostgreSQL de QA `sinertegia_test` en `localhost:56532`, sin conexión a Railway ni a la base habitual.
- Cuenta ADMIN ficticia y registros con prefijo `QA`.
- Viewports: 1440 × 900, 1024 × 900, 768 × 1024 y 390 × 844 px.
- Resultado automatizado: 26 capturas, 0 respuestas HTTP 5xx, 0 errores de consola, 0 desbordamientos del documento y 0 interacciones fallidas.

El resultado estructurado está en `visual-results.json`.

## Comparación con la referencia

### Entregables

La vista conserva el encabezado oscuro, tres indicadores, filtros compactos y una superficie cálida para el directorio. En escritorio reproduce la densidad y la jerarquía de la referencia; en tablet las métricas pasan a dos columnas y en móvil a una. La tabla permanece desplazable dentro de su contenedor y no aumenta el ancho del documento.

Diferencia deliberada: la interfaz presenta versiones y estado de versionado, que son los datos respaldados por el contrato actual. No se inventaron estados de aprobación o revisión para imitar la referencia.

### Productividad

Se verificaron selector de periodo, dos métricas reales y contribuciones por persona. Las cifras proceden de tareas principales completadas; no se añadieron tendencias ni porcentajes históricos ficticios. La tabla conserva contraste y alineación en las cuatro anchuras.

### Usuarios y permisos

El alta manual y el directorio se distinguen como dos superficies. En escritorio se usa una fila compacta; a 768 y 390 px cada usuario se transforma en tarjeta con etiquetas explícitas, controles accesibles y acciones visibles. Los cinco usuarios mostrados pertenecen al escenario QA aislado.

### Detalle de tarea

La composición usa contenido principal y contexto lateral en escritorio, una sola columna en tablet y móvil, y pestañas desplazables en anchuras estrechas. Se verificaron por teclado Descripción, Checklist y Comentarios, además de la presencia de formularios reales para edición y cambio de estado. Subtareas, dependencias y resumen permanecen visibles.

### Chat

Se verificaron conexión WebSocket, acceso al canal general, persistencia antes de confirmar un mensaje y ausencia de duplicados en la interacción ejecutada. La lista de salas se adapta a los permisos y por ello no simula los canales adicionales de la referencia.

Se corrigió la asignación implícita de filas del grid: cuando no había aviso de error, el compositor podía ocupar la fila flexible de mensajes. Encabezado, aviso, flujo de mensajes y compositor ahora tienen filas explícitas. En móvil el campo y el botón conservan dimensiones utilizables.

### Sidebar expandido, colapsado y drawer

En 1440 y 1024 px, el estado colapsado reduce la navegación a iconos y amplía de forma comprobada el área de contenido. En 768 y 390 px se usa drawer con fondo modal. Se verificaron apertura con teclado, cierre con Escape, bloqueo de desplazamiento y devolución del foco al disparador.

Se corrigió un conflicto heredado de `globals.css` que ocultaba dentro del drawer móvil la identidad, el cierre y la información de sesión. El drawer final muestra marca, botón de cierre, navegación autorizada, estado de conexión y cierre de sesión.

## Diferencias restantes frente a la referencia

- Textos, cantidades y nombres corresponden exclusivamente al escenario QA; no se copiaron datos ilustrativos de la referencia.
- Las acciones y pestañas visibles dependen de contratos y permisos reales. No se añadieron botones decorativos.
- En 390 px las tablas anchas se consultan mediante desplazamiento interno; las vistas no generan desbordamiento horizontal global.
- El menú móvil contiene todos los accesos autorizados y puede desplazarse verticalmente cuando la altura disponible no permite mostrarlos simultáneamente.

## Verificaciones funcionales y técnicas

- Tarea: navegación de pestañas por teclado y formularios operativos en los cuatro viewports.
- Chat: conexión en los cuatro viewports y envío/persistencia comprobados en el recorrido autenticado.
- Sidebar: expansión real del contenido, drawer por teclado y restauración de foco.
- `npm test`: 63 aprobadas, 0 fallidas.
- `npm run typecheck`: aprobado.
- `npm run build`: aprobado; Next.js 16.4.5 completó la compilación y generación de 29 páginas.

## Índice de capturas

- `entregables/`: `1440.png`, `1024.png`, `768.png`, `390.png`.
- `productividad/`: `1440.png`, `1024.png`, `768.png`, `390.png`.
- `usuarios/`: `1440.png`, `1024.png`, `768.png`, `390.png`.
- `tarea-detalle/`: `1440.png`, `1024.png`, `768.png`, `390.png`.
- `chat/`: `1440.png`, `1024.png`, `768.png`, `390.png`.
- `sidebar/`: `1440-expandido.png`, `1440-colapsado.png`, `1024-expandido.png`, `1024-colapsado.png`, `768-drawer.png`, `390-drawer.png`.
