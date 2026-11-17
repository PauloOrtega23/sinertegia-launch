import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root=resolve(import.meta.dirname,'..');
const read=(path)=>readFileSync(resolve(root,path),'utf8');

test('el sidebar persiste solo la preferencia visual y ofrece drawer accesible',()=>{
  const source=read('app/components/app-shell-client.tsx');
  const css=read('app/approved-redesign.css');
  assert.match(source,/sinertegia\.sidebar\.collapsed/);
  assert.match(source,/event\.key==="Escape"/);
  assert.match(source,/drawerCloseRef\.current\?\.focus/);
  assert.match(source,/document\.body\.style\.overflow="hidden"/);
  assert.match(source,/aria-expanded=\{!collapsed\}/);
  assert.match(css,/\.approvedShell\.sidebarCollapsed\{grid-template-columns:76px minmax\(0,1fr\)\}/);
  assert.match(css,/\.approvedShell\.sidebarDrawerOpen \.sidebarV3\{transform:translateX\(0\)\}/);
});

test('entregables filtra el conjunto autorizado completo y no inventa estados de revisión',()=>{
  const page=read('app/deliverables/page.tsx');
  const directory=read('app/deliverables/deliverables-directory.tsx');
  assert.match(page,/getDeliverables\(\)/);
  assert.match(directory,/item\._count\.versiones>0/);
  assert.match(directory,/Con versiones/);
  assert.match(directory,/Sin versiones/);
  assert.doesNotMatch(directory,/Aprobados|En revisión/);
  assert.match(directory,/setQuery/);
  assert.match(directory,/setProjectId/);
});

test('productividad muestra una proporción explícita de contribuciones reales',()=>{
  const source=read('app/productivity/page.tsx');
  assert.match(source,/totalContributions=report\.contributors\.reduce/);
  assert.match(source,/item\.total\/totalContributions\*1000/);
  assert.match(source,/% de contribuciones/);
  assert.doesNotMatch(source,/rendimiento|desempeño/);
});

test('las pestañas de tarea mantienen paneles montados y navegación de teclado',()=>{
  const source=read('app/tasks/[id]/task-workspace-tabs.tsx');
  for(const key of ['ArrowRight','ArrowLeft','Home','End'])assert.match(source,new RegExp(key));
  assert.match(source,/hidden=\{active!==panel\.id\}/);
  assert.match(source,/aria-selected=\{active===panel\.id\}/);
  assert.match(source,/aria-controls=\{`task-panel-/);
});

test('el chat conserva confirmación, deduplicación y el texto ante fallo',()=>{
  const source=read('app/components/realtime-chat.tsx');
  assert.match(source,/current\.some\(message=>message\.id===item\.id\)/);
  assert.match(source,/if\(!ack\.ok\)\{setError/);
  assert.ok(source.indexOf('formElement.reset()')>source.indexOf('if(!ack.ok)'));
  assert.match(source,/transports:\["websocket","polling"\]/);
});
