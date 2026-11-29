import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {
  readTaskCreateValues,
  submitTaskCreateInput,
  taskCreateErrorState,
  validateTaskCreateDates,
  validateTaskCreateValues,
} from '../lib/task-create-input.ts';

const form = (entries) => {
  const data = new FormData();
  for (const [key, value] of entries) {
    if (Array.isArray(value)) for (const item of value) data.append(key, item);
    else data.set(key, value);
  }
  return data;
};

const populated = form([
  ['proyectoId', 'project-qa'],
  ['parentId', 'parent-qa'],
  ['titulo', '  QA-AUTO tarea conservada  '],
  ['descripcion', 'Descripción que no debe perderse'],
  ['responsableId', 'user-owner'],
  ['colaboradorIds', ['user-collaborator-a', 'user-collaborator-b']],
  ['prioridad', 'HIGH'],
  ['fechaInicio', '2026-11-16'],
  ['fechaFinEstimada', '2026-11-15'],
  ['fechaLimite', '2026-11-20'],
]);

test('rechaza fechas invertidas antes de crear una tarea', () => {
  const errors = validateTaskCreateDates('2026-11-16', '2026-11-15', '2026-11-20');
  assert.match(errors.fechaFinEstimada, /anterior/i);
});

test('una entrada con fechas invertidas no ejecuta la mutación', async () => {
  let requests = 0;
  const result = await submitTaskCreateInput(
    populated,
    async () => { requests += 1; return {id: 'unexpected'}; },
    () => null,
  );
  assert.equal(requests, 0);
  assert.equal(result.ok, false);
  assert.match(result.state.fieldErrors.fechaFinEstimada, /anterior/i);
});

test('el estado de error conserva todos los valores del formulario', () => {
  const values = readTaskCreateValues(populated);
  const errors = validateTaskCreateValues(values);
  const state = taskCreateErrorState(values, 'Error HTTP controlado', errors);
  assert.equal(state.values.titulo, '  QA-AUTO tarea conservada  ');
  assert.equal(state.values.descripcion, 'Descripción que no debe perderse');
  assert.equal(state.values.proyectoId, 'project-qa');
  assert.equal(state.values.parentId, 'parent-qa');
  assert.equal(state.values.responsableId, 'user-owner');
  assert.deepEqual(state.values.colaboradorIds, ['user-collaborator-a', 'user-collaborator-b']);
  assert.equal(state.values.prioridad, 'HIGH');
  assert.equal(state.values.fechaInicio, '2026-11-16');
  assert.equal(state.values.fechaFinEstimada, '2026-11-15');
  assert.equal(state.values.fechaLimite, '2026-11-20');
  assert.match(state.message, /HTTP/);
});

test('un fallo HTTP simulado conserva los valores y no crea una tarea', async () => {
  const valid = form([
    ['proyectoId', 'project-qa'],
    ['titulo', 'QA-AUTO fallo HTTP'],
    ['descripcion', 'Contenido persistente'],
    ['responsableId', 'user-owner'],
    ['colaboradorIds', ['user-collaborator']],
    ['prioridad', 'URGENT'],
    ['fechaInicio', '2026-11-16'],
    ['fechaFinEstimada', '2026-11-18'],
    ['fechaLimite', '2026-11-20'],
  ]);
  let requests = 0;
  const result = await submitTaskCreateInput(
    valid,
    async () => { requests += 1; throw {status: 503}; },
    (error) => error?.status === 503 ? 'HTTP 503 simulado' : null,
  );
  assert.equal(requests, 1);
  assert.equal(result.ok, false);
  assert.equal(result.state.message, 'HTTP 503 simulado');
  assert.equal(result.state.values.titulo, 'QA-AUTO fallo HTTP');
  assert.equal(result.state.values.descripcion, 'Contenido persistente');
  assert.deepEqual(result.state.values.colaboradorIds, ['user-collaborator']);
  assert.equal(result.state.values.fechaFinEstimada, '2026-11-18');
});

test('responsable y colaborador no se duplican en la entrada normalizada', () => {
  const values = readTaskCreateValues(form([
    ['proyectoId', 'project-qa'], ['titulo', 'Tarea'], ['prioridad', 'MEDIUM'],
    ['responsableId', 'same-user'], ['colaboradorIds', ['same-user', 'other-user', 'other-user']],
  ]));
  assert.deepEqual(values.colaboradorIds, ['other-user']);
});

test('el formulario usa estado de acción, validación local y controles persistentes', () => {
  const source = readFileSync(resolve(import.meta.dirname, '../app/tasks/task-form.tsx'), 'utf8');
  assert.match(source, /useActionState\(action, initialTaskCreateState\)/);
  assert.match(source, /onSubmit=\{submit\}/);
  assert.match(source, /validateTaskCreateDates/);
  assert.match(source, /event\.preventDefault\(\)/);
  assert.match(source, /submittingRef\.current/);
  for (const field of ['titulo', 'descripcion', 'prioridad', 'fechaInicio', 'fechaFinEstimada', 'fechaLimite']) {
    assert.match(source, new RegExp(`name="${field}"[^>]*value=`), `${field} debe permanecer controlado`);
  }
});
