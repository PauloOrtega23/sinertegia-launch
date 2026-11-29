import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
const read=(path)=>readFileSync(resolve(root,path),'utf8');

test('el layout carga Premium V6 despues de la V5',()=>{
  const layout=read('app/layout.tsx');
  assert.ok(layout.includes('premium-v6.css'));
  assert.ok(layout.indexOf('premium-v5.css')<layout.indexOf('premium-v6.css'));
});
test('los avisos se muestran en overlay y soportan exito, error y cierre',()=>{
  const source=read('app/components/route-toasts.tsx');
  assert.match(source,/useSearchParams/);assert.match(source,/searchParams\.get\("message"\)/);
  assert.match(source,/searchParams\.get\("error"\)/);assert.match(source,/role=\{toast\.kind === "error" \? "alert" : "status"\}/);
  assert.match(source,/setToast\(null\)/);assert.match(read('app/premium-v6.css'),/position:fixed/);
});
test('hay skeletons dedicados para las rutas criticas',()=>{
  const routes=['dashboard','projects','projects/[id]','tasks','tasks/[id]','requests','requests/[id]','reports','chat','clients','productivity'];
  for(const route of routes)assert.ok(existsSync(resolve(root,'app',route,'loading.tsx')),`falta loading en ${route}`);
  const skeleton=read('app/components/workspace-skeleton.tsx');
  assert.match(skeleton,/role="status"/);assert.match(skeleton,/skeletonCardV6/);
});
test('tareas muestra progreso verificable sin inventar porcentajes',()=>{
  const task=read('app/tasks/[id]/page.tsx');
  assert.match(task,/completedSubtasks/);assert.match(task,/completedChecklist/);
  assert.match(task,/approvedTaskSummary/);assert.match(task,/label:"Checklist"/);
  assert.match(task,/label:"Comentarios"/);assert.match(task,/label:"Evidencias"/);
});
test('solicitudes conservan acciones y mejoran contexto y conversacion',()=>{
  const list=read('app/requests/page.tsx');const detail=read('app/requests/[id]/page.tsx');
  assert.match(list,/getRequests/);assert.match(list,/requestCardV6/);
  assert.match(detail,/commentRequest\.bind/);assert.match(detail,/updateRequest\.bind/);
  assert.match(detail,/requestMessageBodyV6/);assert.match(detail,/requestContextV6/);
});
test('chat preserva websocket y presenta espacio de conversacion',()=>{
  const chat=read('app/chat/page.tsx');assert.match(chat,/RealtimeChat/);
  assert.match(chat,/approvedChatLayout/);assert.match(chat,/getChatUnread/);
  assert.match(chat,/getTasks/);
});
test('no se reemplazan reglas o componentes de Kanban y Gantt en esta iteracion',()=>{
  assert.ok(existsSync(resolve(root,'app/projects/[id]/kanban-board.tsx')));
  assert.doesNotMatch(read('app/premium-v6.css'),/\.kanbanWorkspaceV4|\.ganttWorkspaceV4/);
});
