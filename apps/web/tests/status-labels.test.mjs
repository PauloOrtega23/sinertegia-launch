import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {projectStatusLabels, taskStatusLabels} from '../lib/status-labels.ts';

const read = (path) => readFileSync(resolve(import.meta.dirname, '..', path), 'utf8');

test('proyectos planeados y tareas pendientes mantienen conceptos distintos', () => {
  assert.equal(projectStatusLabels.PLANNED, 'Planeado');
  assert.equal(taskStatusLabels.PENDING, 'Pendiente');
  assert.notEqual(projectStatusLabels.PLANNED, taskStatusLabels.PENDING);
});

test('las vistas principales consumen el catálogo centralizado', () => {
  for (const path of [
    'app/projects/page.tsx',
    'app/projects/project-form.tsx',
    'app/projects/[id]/page.tsx',
    'app/tasks/page.tsx',
    'app/tasks/[id]/page.tsx',
    'app/reports/page.tsx',
    'app/components/dashboard-preview-card.tsx',
  ]) {
    assert.match(read(path), /status-labels/, `${path} debe importar las etiquetas compartidas`);
  }
});

test('no quedan traducciones locales erróneas de PLANNED', () => {
  const files = [
    'app/projects/page.tsx',
    'app/projects/project-form.tsx',
    'app/projects/[id]/page.tsx',
    'app/reports/page.tsx',
    'app/components/dashboard-preview-card.tsx',
  ];
  for (const path of files) assert.doesNotMatch(read(path), /PLANNED\s*[:>,][^\n]{0,40}Pendiente/);
});
