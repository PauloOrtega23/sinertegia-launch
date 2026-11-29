import assert from 'node:assert/strict';
import test from 'node:test';
import {taskContentInput,taskScheduleInput} from '../lib/task-edit-input.ts';

const form=(items)=>{const data=new FormData();for(const [k,v] of Object.entries(items))data.set(k,v);return data;};

test('task editor trims content and maps empty description to null',()=>{
  const result=taskContentInput(form({titulo:'  Trabajo  ',descripcion:'   ',prioridad:'HIGH'}));
  assert.deepEqual(result,{value:{titulo:'Trabajo',descripcion:null,prioridad:'HIGH'}});
});
test('rejects empty task title and unapproved priority',()=>{
  assert.match(taskContentInput(form({titulo:'  ',prioridad:'HIGH'})).error,/título/i);
  assert.match(taskContentInput(form({titulo:'Tarea',prioridad:'SURPRISE'})).error,/prioridad/i);
});
test('rejects content exceeding backend length',()=>{
  assert.match(taskContentInput(form({titulo:'T'.repeat(161),prioridad:'LOW'})).error,/160/);
  assert.match(taskContentInput(form({titulo:'Tarea',descripcion:'X'.repeat(5001),prioridad:'LOW'})).error,/5000/);
});
test('prevents impossible dates, invalid format and reversed schedule',()=>{
  assert.match(taskScheduleInput(form({fechaInicio:'2026-02-30'})).error,/fecha/i);
  assert.match(taskScheduleInput(form({fechaInicio:'2026-11-07T04:00:00Z'})).error,/fecha/i);
  assert.match(taskScheduleInput(form({fechaInicio:'2026-11-09',fechaFinEstimada:'2026-11-07'})).error,/anterior/i);
});
test('allows unset dates and valid leap days',()=>{
  assert.deepEqual(taskScheduleInput(form({fechaInicio:'2028-02-29',fechaFinEstimada:'',fechaLimite:''})),{value:{fechaInicio:'2028-02-29',fechaFinEstimada:null,fechaLimite:null}});
});
