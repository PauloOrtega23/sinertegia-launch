"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { Task } from "../../../lib/api";

const states = [["PENDING", "Pendiente"], ["ASSIGNED", "Asignada"], ["IN_PROGRESS", "En proceso"], ["PAUSED", "Pausada"], ["IN_REVIEW", "En revisión"], ["COMPLETED", "Completada"], ["CANCELLED", "Cancelada"]] as const;
const priorities: Record<string,string> = { LOW:"Baja", MEDIUM:"Media", HIGH:"Alta", URGENT:"Urgente" };
type State = typeof states[number][0];
const dateLabel=(value:string)=>new Intl.DateTimeFormat("es-MX",{day:"2-digit",month:"short",timeZone:"UTC"}).format(new Date(value));

function normalized(items:Task[]){return states.flatMap(([state])=>items.filter(item=>item.estado===state).sort((a,b)=>(a.ordenKanban??0)-(b.ordenKanban??0)).map((item,index)=>({...item,ordenKanban:index})));}

export function KanbanBoard({initialTasks,canPlan}:{initialTasks:Task[];canPlan:boolean}){
  const [tasks,setTasks]=useState(()=>normalized(initialTasks));
  const [error,setError]=useState("");
  const [view,setView]=useState<"active"|"closed"|"all">("active");
  const [busy,setBusy]=useState<string|null>(null);
  const [grabbed,setGrabbed]=useState<string|null>(null);
  const previous=useRef<Task[]>(tasks);
  const displayedStates=states.filter(([state])=>view==="all"||(view==="closed"?["COMPLETED","CANCELLED"].includes(state):!["COMPLETED","CANCELLED"].includes(state)));
  const grouped=useMemo(()=>Object.fromEntries(states.map(([state])=>[state,tasks.filter(item=>item.estado===state).sort((a,b)=>(a.ordenKanban??0)-(b.ordenKanban??0))])) as Record<State,Task[]>,[tasks]);

  async function move(taskId:string,target:State,position:number){
    if(!canPlan||busy)return;
    const snapshot=tasks;previous.current=snapshot;setError("");
    const next=normalized(snapshot.map(item=>item.id===taskId?{...item,estado:target,ordenKanban:position}:item));
    const targetItems=next.filter(item=>item.estado===target&&item.id!==taskId);targetItems.splice(Math.min(position,targetItems.length),0,next.find(item=>item.id===taskId)!);
    const optimistic=normalized(next.filter(item=>item.estado!==target).concat(targetItems.map((item,index)=>({...item,ordenKanban:index}))));
    setTasks(optimistic);setBusy(taskId);
    try{
      const response=await fetch(`/api/kanban/${encodeURIComponent(taskId)}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({estado:target,position})});
      if(!response.ok){let message="No se pudo guardar el movimiento.";try{const body=await response.json() as {message?:string|string[]};message=Array.isArray(body.message)?body.message.join(". "):body.message??message}catch{}throw new Error(message);}
    }catch(reason){setTasks(snapshot);setError(reason instanceof Error?reason.message:"No se pudo guardar el movimiento.");}
    finally{setBusy(null);setGrabbed(null);}
  }

  function keyboard(event:React.KeyboardEvent<HTMLButtonElement>,task:Task){
    const index=states.findIndex(([value])=>value===task.estado);const column=grouped[task.estado as State];const position=column.findIndex(item=>item.id===task.id);
    if(event.key===" "||event.key==="Enter"){event.preventDefault();setGrabbed(value=>value===task.id?null:task.id);return;}
    if(event.key==="Escape"){setGrabbed(null);return;}
    if(grabbed!==task.id)return;
    if(event.key==="ArrowLeft"&&index>0){event.preventDefault();void move(task.id,states[index-1][0],grouped[states[index-1][0]].length);}
    if(event.key==="ArrowRight"&&index<states.length-1){event.preventDefault();void move(task.id,states[index+1][0],grouped[states[index+1][0]].length);}
    if(event.key==="ArrowUp"&&position>0){event.preventDefault();void move(task.id,task.estado as State,position-1);}
    if(event.key==="ArrowDown"&&position<column.length-1){event.preventDefault();void move(task.id,task.estado as State,position+1);}
  }

  return <div className="kanbanWorkspaceV4">
    <header className="kanbanToolbarV4">
      <div><span className="detailLabel">Flujo de trabajo</span><h2>Tablero Kanban</h2><p>{canPlan?"Mueve tarjetas entre estados; los cambios se guardan en el proyecto.":"Consulta el avance. Los movimientos están reservados a personas autorizadas."}</p></div>
      <div className="kanbanViewSwitcherV4" role="group" aria-label="Mostrar columnas Kanban">
        {([ ["active","En curso"],["closed","Cerradas"],["all","Todas"] ] as const).map(([value,label])=><button key={value} type="button" className={view===value?"isActive":""} aria-pressed={view===value} onClick={()=>setView(value)}>{label}</button>)}
      </div>
    </header>
    <div className="kanbanSnapshotV5" aria-label="Resumen de estados del proyecto"><div><strong>{tasks.length}</strong><span>Tareas del proyecto</span></div><div><strong>{tasks.filter(task=>!["COMPLETED","CANCELLED"].includes(task.estado)).length}</strong><span>En curso</span></div><div><strong>{tasks.filter(task=>task.estado==="COMPLETED").length}</strong><span>Completadas</span></div><div><strong>{tasks.filter(task=>task.estado==="CANCELLED").length}</strong><span>Canceladas</span></div></div>
    {error&&<p className="notice noticeError" role="alert">{error} El tablero volvió a su estado anterior.</p>}
    <p className="kanbanHelp">{canPlan?"Arrastra, usa las flechas de las tarjetas o pulsa Tomar para mover con el teclado.":"Tablero de solo lectura."} Desliza horizontalmente para consultar más columnas.</p>
    <section className="kanbanBoard" aria-label="Tablero Kanban">{displayedStates.map(([state,label])=><article className="kanbanColumn" key={state} data-kanban-drop={state} onPointerUp={()=>{if(grabbed&&!busy)void move(grabbed,state,grouped[state].length)}} onDragOver={event=>{if(canPlan)event.preventDefault()}} onDrop={event=>{event.preventDefault();const id=event.dataTransfer.getData("text/task-id");if(id)void move(id,state,grouped[state].length)}}>
      <header><span className={`kanbanDot taskStatus${state}`}/><h2>{label}</h2><span className="kanbanCountV4">{grouped[state].length}</span></header>
      <div className="kanbanStack">{grouped[state].map((task,index)=><div className={`kanbanCard${grabbed===task.id?" grabbed":""}`} key={task.id} draggable={canPlan&&!busy} onDragStart={event=>{event.dataTransfer.setData("text/task-id",task.id);event.dataTransfer.effectAllowed="move";setGrabbed(task.id)}} onDragEnd={()=>setGrabbed(null)}>
        <div className="kanbanCardTop"><span className={`priorityTag priority${task.prioridad}`}>{priorities[task.prioridad]??task.prioridad}</span><span className="kanbanOrder">#{index+1}</span></div>
        <Link href={`/tasks/${task.id}`}>{task.titulo}</Link>
        <p className="kanbanCardOwnerV4"><span aria-hidden="true">●</span>{task.responsableMiembro?.usuario.nombre??"Sin responsable"}</p>
        <div className="kanbanCardContextV5">{task.parentId&&<span>Subtarea</span>}{Boolean(task._count?.subtareas)&&<span>{task._count!.subtareas} subtareas</span>}{(task.fechaLimite||task.fechaFinEstimada)&&<span>Vence: {dateLabel((task.fechaLimite||task.fechaFinEstimada)!)}</span>}</div>
        {canPlan&&<div className="kanbanControls"><label className="kanbanStatusSelectV5"><span>Mover a</span><select aria-label={`Cambiar estado de ${task.titulo}`} value={task.estado} onChange={event=>void move(task.id,event.target.value as State,grouped[event.target.value as State].length)} disabled={busy!==null}>{states.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><button type="button" aria-pressed={grabbed===task.id} aria-label={`Tomar ${task.titulo} para mover con teclado o táctil`} onPointerDown={event=>{if(event.pointerType!=="mouse")setGrabbed(task.id)}} onKeyDown={event=>keyboard(event,task)} onClick={()=>setGrabbed(value=>value===task.id?null:task.id)} disabled={busy===task.id}>{busy===task.id?"Guardando…":grabbed===task.id?"Soltar":"Mover"}</button><button type="button" onClick={()=>{const i=states.findIndex(([value])=>value===state);if(i>0)void move(task.id,states[i-1][0],grouped[states[i-1][0]].length)}} disabled={busy!==null||state===states[0][0]} aria-label={`Mover ${task.titulo} a la columna anterior`}>←</button><button type="button" onClick={()=>{const i=states.findIndex(([value])=>value===state);if(i<states.length-1)void move(task.id,states[i+1][0],grouped[states[i+1][0]].length)}} disabled={busy!==null||state===states[states.length-1][0]} aria-label={`Mover ${task.titulo} a la columna siguiente`}>→</button></div>}
      </div>)}{!grouped[state].length&&<p className="kanbanEmpty">Sin tareas en este estado.</p>}</div>
    </article>)}</section>
    <p className="kanbanFooterV4">Vista: {view==="active"?"5 estados en curso":view==="closed"?"2 estados cerrados":"7 estados"} · {tasks.length} tareas del proyecto. Los cambios respetan permisos y validaciones de la API.</p>
  </div>;
}
