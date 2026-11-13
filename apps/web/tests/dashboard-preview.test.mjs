import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { entityHref, hasMoreItems, previewItems, readableAction } from '../lib/dashboard-preview.ts';

test('la vista previa admite 0, 1 y 3 registros sin inventar espacios', () => {
  assert.deepEqual(previewItems([]), []);
  assert.deepEqual(previewItems([{ id: 1 }]), [{ id: 1 }]);
  assert.equal(previewItems([{ id: 1 }, { id: 2 }, { id: 3 }]).length, 3);
});

test('la vista previa limita a 3 y habilita Ver más solo cuando corresponde', () => {
  const rows = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
  assert.deepEqual(previewItems(rows).map((row) => row.id), [1, 2, 3]);
  assert.equal(hasMoreItems(4, 3), true);
  assert.equal(hasMoreItems(3, 3), false);
  assert.equal(hasMoreItems(1, 1), false);
});

test('actividad traduce acciones y construye accesos autorizables a detalle', () => {
  assert.equal(readableAction('UPDATE_REQUEST'), 'Actualizó una solicitud');
  assert.equal(entityHref('Solicitud', 'request-id'), '/requests/request-id');
  assert.equal(entityHref('Tarea', 'task id'), '/tasks/task%20id');
  assert.equal(entityHref('Desconocido', 'id'), null);
});

test('el modal usa dialog, Escape nativo, restauración de foco y carga progresiva', () => {
  const source = readFileSync(resolve(import.meta.dirname, '../app/components/dashboard-preview-card.tsx'), 'utf8');
  assert.match(source, /dialog\.showModal\(\)/);
  assert.match(source, /onCancel=\{\(event\)/);
  assert.match(source, /event\.preventDefault\(\)/);
  assert.match(source, /triggerRef\.current\?\.focus\(\)/);
  assert.match(source, /document\.documentElement\.style\.overflow = "hidden"/);
  assert.match(source, /document\.documentElement\.style\.overflow = previousOverflow/);
  assert.match(source, /Cargar más/);
  assert.match(source, /href=\{`\/requests\/\$\{request\.id\}`\}/);
});

test('las filas operativas reservan columnas y alturas exactamente uniformes', () => {
  const styles = readFileSync(resolve(import.meta.dirname, '../app/dashboard-previews.css'), 'utf8');
  assert.match(styles, /\.dashboardOperationsGrid\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important;[^}]*align-items:stretch!important/);
  assert.match(styles, /\.dashboardSupportGrid\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important;[^}]*align-items:stretch!important/);
  assert.match(styles, /\.dashboardOperationsGrid>\.dashboardPreviewCard,\.dashboardSupportGrid>\.dashboardPreviewCard\{[^}]*grid-template-rows:auto minmax\(0,1fr\) auto;[^}]*height:var\(--dashboard-preview-card-height\)!important/);
  assert.doesNotMatch(styles, /\.dashboardPreviewCard\{[^}]*height:auto!important/);
});

test('cada tarjeta conserva una zona inferior alineada con Ver más o acceso al módulo', () => {
  const source = readFileSync(resolve(import.meta.dirname, '../app/components/dashboard-preview-card.tsx'), 'utf8');
  assert.match(source, /initialItems\.slice\(0, 3\)/);
  assert.match(source, /<footer className="dashboardPreviewFooter">\{more \?/);
  assert.match(source, /className="dashboardMoreButton"/);
  assert.match(source, /className="dashboardSectionLink"/);
  assert.match(source, /className="dashboardPreviewFooterSpacer"/);
});
