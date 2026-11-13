import assert from 'node:assert/strict';
import test from 'node:test';
import {taskUrgency,taskUrgencyLabel,workSort} from '../lib/work-priorities.ts';
const now=new Date('2026-11-11T16:00:00-06:00');
const base={estado:'PENDING',prioridad:'MEDIUM'};
test('vencida, hoy y próxima se calculan en Ciudad de México',()=>{
 assert.equal(taskUrgency({...base,fechaLimite:'2026-11-10T00:00:00.000Z'},now),'OVERDUE');
 assert.equal(taskUrgency({...base,fechaLimite:'2026-11-11T00:00:00.000Z'},now),'TODAY');
 assert.equal(taskUrgency({...base,fechaLimite:'2026-11-17T00:00:00.000Z'},now),'SOON');
 assert.equal(taskUrgency({...base,fechaLimite:'2026-11-22T00:00:00.000Z'},now),null);
});
test('no indica urgencia para tareas cerradas',()=>{
 assert.equal(taskUrgency({...base,estado:'COMPLETED',fechaLimite:'2026-11-10'},now),null);
 assert.equal(taskUrgency({...base,estado:'CANCELLED',fechaLimite:'2026-11-10'},now),null);
});
test('la prioridad y vencimiento determinan el orden',()=>{
 const tasks=[
  {...base,fechaLimite:'2026-11-17',titulo:'proxima'},
  {...base,fechaLimite:'2026-11-09',titulo:'vencida'},
  {...base,prioridad:'URGENT',fechaLimite:'2026-11-11',titulo:'hoy'},
 ];
 assert.deepEqual(tasks.sort((a,b)=>workSort(a,b,now)).map(x=>x.titulo),['vencida','hoy','proxima']);
 assert.equal(taskUrgencyLabel(tasks[0],now),'Vencida');
});
