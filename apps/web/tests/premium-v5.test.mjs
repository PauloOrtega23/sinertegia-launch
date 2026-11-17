import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(file)=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('dashboard separa visualmente los gráficos y los indicadores operativos',()=>{
  const source=read('app/dashboard/page.tsx');
  assert.match(source,/dashboardInsightGridV5/);
  assert.match(source,/dashboardPulseStripV5/);
  assert.doesNotMatch(source,/dashboardAnalysisV4/);
  assert.match(source,/dashboard\.summary\.pendingRequests/);
  assert.match(source,/taskDistribution\.map/);
});
test('Kanban permite seleccionar directamente un estado sin perder los siete existentes',()=>{
  const source=read('app/projects/[id]/kanban-board.tsx');
  const labels=read('lib/status-labels.ts');
  assert.match(source,/kanbanStatusSelectV5/);
  assert.match(source,/onChange=\{event=>void move/);
  assert.match(source,/kanbanTaskStatuses/);
  for(const state of ['PENDING','ASSIGNED','IN_PROGRESS','PAUSED','IN_REVIEW','COMPLETED','CANCELLED']) assert.ok(labels.includes(state),state);
});
test('Gantt muestra fechas reales y las tareas que todavía requieren programación',()=>{
  const source=read('app/projects/[id]/page.tsx');
  assert.match(source,/ganttSummaryV5/);
  assert.match(source,/ganttTodayLineV5/);
  assert.match(source,/ganttUnscheduledV5/);
  assert.match(source,/ganttEditDatesV5/);
  assert.match(source,/updateGanttDates\.bind/);
});
test('los estilos V5 se importan después de V4 y contemplan cambios responsivos',()=>{
  const layout=read('app/layout.tsx');
  assert.ok(layout.indexOf('premium-v5.css')>layout.indexOf('premium-v4.css'));
  const css=read('app/premium-v5.css');
  assert.match(css,/@media\(max-width:580px\)/);
  assert.match(css,/dashboardPulseCardV5:focus-visible/);
});
