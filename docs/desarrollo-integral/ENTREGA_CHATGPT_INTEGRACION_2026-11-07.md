# Entrega de código integral para revisión — 7 noviembre 2026

**Estado real: entrega ampliada de desarrollo, NO versión final de producción.** Parte de la implementación nueva no se pudo ejecutar contra PostgreSQL ni compilar íntegramente en el entorno de generación del ZIP; requiere validación en Windows. No se han hecho commits, push, merges ni cambios Android.

## Punto de partida

Se trabajó sobre `SinertegiaLaunch_SEGUNDA_ENTREGA_CODIGO.zip`, que ya incluía cambios previos de Agenda y edición de Tareas. Se preservó el código existente.

## Nuevas funcionalidades incluidas

1. **Reuniones:** `Reunion` en Prisma; propuesta desde cuenta cliente para un proyecto de su empresa; aceptar, rechazar o contrapropuesta por ADMIN/responsable de proyecto; alternativa confirmada solo después de aceptación explícita del cliente; notificaciones y auditoría; listado y formulario en `/meetings` en la web. Se integra con Agenda y Dashboard. Los estados técnicos concretos requieren ratificación P-06.
2. **Entregables:** nuevas versiones **privadas por defecto**; publicación explícita a clientes; respuesta `APPROVE`/`CHANGES_REQUESTED` de cuenta autorizada de la propia empresa; confirmación oficial posterior por ADMIN/responsable principal; historial de versiones y feedback en la web; descargas protegidas y proyección cliente aislada. Reglas de conservación/retirada y almacenamiento productivo siguen abiertas (P-06, P-07).
3. **Proyectos cliente:** GET `/client/projects` y detalle; solo empresa propia y campos autorizados. El porcentaje parcial se devuelve como `null` hasta decidir P-01: no se inventó un avance.
4. **Recuperación de contraseña cliente:** token aleatorio almacenado como hash, de un uso, caducidad de 60 minutos, limitación básica de solicitudes por cuenta, respuesta genérica, entrega por proveedor configurable y **revocación inmediata de JWT cliente anteriores** al incrementar `sessionVersion`.
5. **Dashboard:** cálculo de **tareas principales completadas / total de tareas principales no canceladas** para no mostrar porcentajes siempre nulos. Esto **no** sustituye el cálculo de progreso parcial por subtareas que sigue pendiente P-01.
6. **Contratos:** `contracts/openapi.yaml` actualizado a 0.9.0 con rutas cliente e internas nuevas. No reemplaza la validación de OpenAPI por revisión humana.
7. **Prueba HTTP nueva:** `apps/api/src/meetings/client-flows.http.spec.ts`, incluida ahora en `npm run test:http` y en el arnés de PowerShell, comprueba aislamiento entre dos empresas, revisión de entregables, reuniones y caducidad de token JWT tras recuperación.

## Migraciones nuevas: NO aplicar automáticamente a bases habituales

- `20261107180000_client_meetings` — reuniones y claves foráneas.
- `20261107183000_client_deliverable_feedback` — visibilidad por versión y respuestas de cliente.
- `20261107190000_client_password_recovery` — recuperación y `sessionVersion`.

Son migraciones aditivas, diseñadas para conservar datos, pero **no se han comprobado sobre tu base existente**. Validarlas primero con `scripts/Test-Clients-HttpIntegration.ps1` y revisar con Jedidah antes de cualquier promoción.

## Verificaciones ejecutadas en este entorno

- Pruebas puras de calendario web: **7/7**.
- Pruebas puras de edición de tareas web: **5/5**.
- Pruebas puras de rango Agenda API: **2/2**.
- Pruebas puras de reuniones/entregables API: **4/4**.
- **Total: 18/18 pruebas de lógica aprobadas.**
- Análisis de sintaxis TypeScript/TSX de 125 fuentes (excluyendo código generado): sin errores sintácticos.
- YAML OpenAPI 0.9.0: parseado correctamente.

## Verificaciones NO realizadas en este entorno

- `npm ci` completo (registro npm inaccesible por fallo DNS).
- `prisma generate`/`prisma validate` usando el CLI instalado.
- `nest build`, `next build`, `typecheck` reales con todos los tipos instalados.
- Prueba HTTP nueva con PostgreSQL en Docker y WebSocket.
- Validación en navegador, móvil real, carga de archivos productiva o despliegue.

**Los 20/20 unitarios y 5/5 HTTP que constan en `ESTADO_DESARROLLO.md` son resultados previos declarados por Codex, NO pruebas de estas últimas modificaciones.** La nueva expectativa es comprobar seis suites HTTP en Windows, no declarar automáticamente `6/6` aquí.

## Pendientes de alcance y decisiones

- **WEB-08 Gantt:** propagación automática, desfases, días hábiles y restricción temporal P-03; no simular.
- **WEB-12 Solicitudes internas** y **WEB-15 Inventario:** bloqueados por campos/estados/permisos y norma de cantidades P-08; no marcarlos terminados.
- **WEB-10 Productividad / Dashboard:** progreso P-01 y reapertura P-02.
- **WEB-13/14:** ratificar estados y transición P-06; políticas de archivo/retención y proveedor P-07.
- **WEB-01 / Android:** proveedor productivo de correo, URLs de recuperación, integración de pantalla Android y pruebas end-to-end.
- Revisión visual Premium v2 de todas las pantallas y accesibilidad en navegador.
- Revisión de contratos/pruebas por Jedidah y consumo Android por Eliezer.

## Cómo continuar

1. Ejecuta `docs/desarrollo-integral/GUIA_PRUEBAS_WINDOWS.md` **sobre una copia aislada**.
2. Envía los errores concretos de compilación/Prisma/HTTP para corregirlos antes de fusionar cambios.
3. Después de validar, decidir en equipo P-01 a P-08 y cerrar las implementaciones bloqueadas.
4. **No reemplaces tu repositorio local a ciegas**: si Codex trabajó mientras se preparaba esta entrega, integra mediante comparación de diffs y pruebas.
