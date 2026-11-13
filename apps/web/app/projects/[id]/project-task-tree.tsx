import type { ReactNode } from "react";
import Link from "next/link";
import { UiIcon } from "../../components/ui-icon";
import { taskUrgency, taskUrgencyLabel, workSort } from "../../../lib/work-priorities";
import type { Task } from "../../../lib/api";

const states:Record<string,string>={PENDING:"Pendiente",ASSIGNED:"Asignada",IN_PROGRESS:"En proceso",PAUSED:"Pausada",IN_REVIEW:"En revisión",COMPLETED:"Completada",CANCELLED:"Cancelada"};
const priorities:Record<string,string>={LOW:"Baja",MEDIUM:"Media",HIGH:"Alta",URGENT:"Urgente"};
const isDone=(task:Task)=>task.estado==="COMPLETED";

export function ProjectTaskTree({tasks,projectId,canCreate}:{tasks:Task[];projectId:string;canCreate:boolean}){
  const now=new Date();
  const byId=new Map(tasks.map(task=>[task.id,task]));
  const children=new Map<string,Task[]>();
  for(const task of tasks){if(task.parentId&&byId.has(task.parentId)){const siblings=children.get(task.parentId)??[];siblings.push(task);children.set(task.parentId,siblings);}}
  const roots=tasks.filter(task=>!task.parentId||!byId.has(task.parentId));
  const ordered=(values:Task[])=>[...values].sort((a,b)=>workSort(a,b,now));
  const renderTask=(task:Task,level:number,ancestors:Set<string>):ReactNode=>{
    if(ancestors.has(task.id))return null;
    const nested=ordered(children.get(task.id)??[]);
    const finished=nested.filter(isDone).length;
    const urgency=taskUrgency(task,now);
    const blocked=task.dependeDe?.filter(dep=>dep.dependeDe.estado!=="COMPLETED")??[];
    const treeNext=new Set([...ancestors,task.id]);
    return <li key={task.id} className={level===0?"projectTaskRoot":"projectTaskChild"}>
      <article className={`projectTaskNode ${isDone(task)?"isCompleted":""}`}>
        <div className="projectTaskNodeTop"><span className="taskRelationIcon"><UiIcon name={level?"list":"tasks"} size={16}/></span><div className="projectTaskIdentity"><span className="taskTypeHint">{level?"Subtarea":"Tarea principal"}</span><h3><Link href={`/tasks/${task.id}`}>{task.titulo}</Link></h3><p>{task.responsableMiembro?.usuario.nombre??"Sin asignar"} · {task.fechaLimite?taskUrgencyLabel(task,now):"Sin fecha límite"}</p></div><span className={`statusBadge taskStatus taskStatus${task.estado}`}>{states[task.estado]??task.estado}</span></div>
        <div className="projectTaskNodeMeta"><span className={`priorityTag priority${task.prioridad}`}>{priorities[task.prioridad]??task.prioridad}</span>{urgency&&<span className={`workDue workDue${urgency}`}>{taskUrgencyLabel(task,now)}</span>}{nested.length>0&&<span className="taskRelationBadge"><UiIcon name="list" size={14}/>{finished}/{nested.length} subtareas completadas</span>}{task.dependeDe?.length? <span className="taskRelationBadge"><UiIcon name="clock" size={14}/>{blocked.length?`${blocked.length} dependencia(s) sin completar`:"Dependencias cumplidas"}</span>:null}{task._count?.checklist?<span className="taskRelationBadge"><UiIcon name="check" size={14}/>{task._count.checklist} pasos de checklist</span>:null}</div>
        {task.dependeDe?.length? <div className="projectTaskDependencies"><strong>Depende de:</strong>{task.dependeDe.map(dep=><Link key={dep.dependeDe.id} href={`/tasks/${dep.dependeDe.id}`}>{dep.dependeDe.titulo} <small>({states[dep.dependeDe.estado]??dep.dependeDe.estado})</small></Link>)}</div>:null}
        <footer className="projectTaskNodeActions"><Link href={`/tasks/${task.id}`}>Ver detalle</Link>{canCreate&&<Link href={`/tasks/new?projectId=${encodeURIComponent(projectId)}&parentId=${encodeURIComponent(task.id)}`}>+ Añadir subtarea</Link>}</footer>
      </article>
      {nested.length>0&&<ul className="projectTaskChildren">{nested.map(child=>renderTask(child,level+1,treeNext))}</ul>}
    </li>;
  };
  const main=tasks.filter(task=>!task.parentId).length;
  const completed=tasks.filter(isDone).length;
  return <section className="projectTasksSurface"><div className="projectTasksHeading"><div><span className="detailLabel">Trabajo organizado por proyecto</span><h2>Tareas y subtareas</h2><p>Las subtareas aparecen debajo de su tarea principal. Las dependencias indican qué trabajo debe realizarse antes, pero no cambian la jerarquía.</p></div>{canCreate&&<Link className="contextAction" href={`/tasks/new?projectId=${encodeURIComponent(projectId)}`}><span aria-hidden="true">+</span>Nueva tarea</Link>}</div>
    <div className="projectTaskSummary"><span><strong>{main}</strong> tareas principales</span><span><strong>{tasks.length-main}</strong> subtareas</span><span><strong>{completed}</strong> completadas (incluye subtareas)</span></div>
    {tasks.length?<ul className="projectTaskTree">{ordered(roots).map(task=>renderTask(task,0,new Set()))}</ul>:<div className="workspaceEmpty"><UiIcon name="tasks" size={34}/><h2>Aún no hay tareas en este proyecto</h2><p>Empieza con una tarea principal. Después podrás agregar subtareas, checklist y dependencias desde su detalle.</p>{canCreate&&<Link className="btn" href={`/tasks/new?projectId=${encodeURIComponent(projectId)}`}>Crear primera tarea</Link>}</div>}
  </section>;
}
