# Sinertegia Launch — Segunda entrega de ChatGPT

## Alcance real de esta entrega

- Pantalla de edición de tareas con reglas de visibilidad por rol.
- Modificación de título, descripción y prioridad.
- Modificación de fechas (sin inventar propagación Gantt P-03).
- Reasignación de responsable solo por ADMIN y sin duplicarlo con colaboradores.
- Agregar/retirar colaboradores; agregar/retirar dependencias protegidas contra ciclos por API existente.
- Crear subtareas desde la tarea principal, reutilizando `POST /tasks`.
- Corrección del selector de proyectos para incluir todas las páginas.
- Validación pura de los formularios y 5 pruebas nuevas.

## Verificaciones de esta copia

- 5/5 pruebas nuevas de Tareas.
- 7/7 pruebas de calendario web y 2/2 de rango API ya desarrolladas antes: 14/14 ligeras en total.
- Análisis sintáctico TypeScript de los archivos cambiados: sin errores de sintaxis.
- **Typecheck/build completos, pruebas PostgreSQL/HTTP y revisión visual no se pudieron ejecutar aquí** porque el directorio `node_modules` no contiene todas las definiciones requeridas y el registro npm no estaba accesible previamente.
- No se ejecutaron migraciones ni se editaron componentes Android.

## Integración en Windows

Para los archivos del ZIP de cambios, copia las rutas conservando su estructura dentro de `SinertegiaLaunch` (haz copia de seguridad o usa una rama antes de sobrescribir). No copies ni elimines directorios de dependencias. Después ejecuta:

```powershell
cd C:\Users\paulo\Desktop\SinertegiaLaunch\apps\web
npm ci
npm run test:tasks
npm run test:calendar
npm run typecheck
npm run build

cd ..\api
npm ci
npm run test:agenda
npm run test:unit
npm run build

cd ..\..
.\scripts\Test-Clients-HttpIntegration.ps1
```

Verifica en el navegador: `/tasks/[id]/edit`, nuevas subtareas, asignaciones y dependencias. Los permisos se revisan en la API, no únicamente desde la interfaz.

## Lo que NO está terminado todavía

WEB-06 no está certificado como COMPLETADO. P-01/P-02 afectan cálculos, reaperturas y métricas; P-03 Gantt; P-06 reuniones/entregables; P-07 archivos; P-08 solicitudes internas e inventario. También falta la validación integral de los 18 módulos, proveedores y despliegue. No considerar esta entrega como un sistema final listo para producción.
