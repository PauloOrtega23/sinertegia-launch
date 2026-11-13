import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { PageHeader } from "../components/page-header";
import { UiIcon } from "../components/ui-icon";
import { getAllTasks, getMe, getProjects } from "../../lib/api";
import { taskUrgency, taskUrgencyLabel } from "../../lib/work-priorities";

const states:Record<string,string>={PENDING:"Pendiente",ASSIGNED:"Asignada",IN_PROGRESS:"En proceso",PAUSED:"Pausada",IN_REVIEW:"En revisión",COMPLETED:"Completada",CANCELLED:"Cancelada"};
const priorities:Record<string,string>={LOW:"Baja",MEDIUM:"Media",HIGH:"Alta",URGENT:"Urgente"};
type Query=Promise<{q?:string;projectId?:string;state?:string;priority?:string;scope?:string;page?:string;message?:string;error?:string}>;

export default async function TasksPage({searchParams}:{searchParams:Query}) {
  const params=await searchParams; const user=await getMe();
  const projectId=params.projectId||undefined;
  const scope=params.scope==="all"||projectId?"all":"mine";
  const q=params.q?.trim()??"";
  const state=Object.hasOwn(states,params.state??"")?params.state:undefined;
  const priority=Object.hasOwn(priorities,params.priority??"")?params.priority:undefined;
  const page=Math.max(1,Number(params.page??"1")||1);
  const [{data,meta},firstProjects]=await Promise.all([getAllTasks({q,projectId,state,priority,page,mine:scope==="mine"}),getProjects({page:1})]);
  const projects=[...firstProjects.data];
  for(let number=2;number<=firstProjects.meta.totalPages;number++){const next=await getProjects({page:number});projects.push(...next.data);}
  const canCreate=projects.some(project=>user.roles.includes("ADMIN")||project.responsable?.id===user.id);
  const url=(nextPage:number,nextScope=scope)=>`/tasks?${new URLSearchParams({scope:nextScope,...(q?{q}:{}),...(projectId?{projectId}:{}),...(state?{state}:{}),...(priority?{priority}:{}),page:String(nextPage)})}`;
  return <AppShell><PageHeader eyebrow="Mi espacio de trabajo" title={projectId?"Tareas del proyecto":"Mis tareas"} description="Consulta tus asignaciones y colaboraciones. Para crear y organizar trabajo, abre primero el proyecto." action={canCreate&&<Link className="contextAction" href={projectId?`/tasks/new?projectId=${encodeURIComponent(projectId)}`:"/projects"}><span aria-hidden="true">+</span>{projectId?"Nueva tarea":"Abrir proyectos"}</Link>}/>
    {params.message&&<p role="status" className="notice routeFlashFallbackV6">{params.message}</p>}{params.error&&<p role="alert" className="notice noticeError routeFlashFallbackV6">{params.error}</p>}
    {!projectId&&<nav className="workScopeTabs" aria-label="Alcance de tareas"><Link href="/tasks?scope=mine" className={scope==="mine"?"active":""}>Asignadas o en colaboración</Link><Link href="/tasks?scope=all" className={scope==="all"?"active":""}>Todos los proyectos accesibles</Link></nav>}
    <section className="directorySurface"><div className="directoryToolbar"><form className="directoryFilters" method="GET"><input type="hidden" name="scope" value={scope}/><label className="searchField"><UiIcon name="search"/><span className="srOnly">Buscar tarea</span><input name="q" defaultValue={q} maxLength={160} placeholder="Buscar tareas..."/></label><label className="statusSelect"><span>Proyecto</span><select name="projectId" defaultValue={projectId??""}><option value="">Todos</option>{projects.map(project=><option value={project.id} key={project.id}>{project.nombre}</option>)}</select></label><label className="statusSelect"><span>Estado</span><select name="state" defaultValue={state??""}><option value="">Todos</option>{Object.entries(states).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label><label className="statusSelect"><span>Prioridad</span><select name="priority" defaultValue={priority??""}><option value="">Todas</option>{Object.entries(priorities).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label><button type="submit" className="filterButton"><UiIcon name="filter"/>Filtrar</button>{(q||projectId||state||priority)&&<Link className="clearFilter" href={`/tasks?scope=${scope}`}>Limpiar</Link>}</form></div>
      {data.length?<div className="premiumTableWrap"><table className="premiumTable"><thead><tr><th>Tarea</th><th>Proyecto</th><th>Responsable</th><th>Prioridad</th><th>Estado</th><th>Plazo</th></tr></thead><tbody>{data.map(task=>{const urgency=taskUrgency(task,new Date());return <tr key={task.id}><td><Link href={`/tasks/${task.id}`} className="entityCell"><span className="entityIcon"><UiIcon name="tasks"/></span><span><strong>{task.titulo}</strong>{task.parentId&&<small className="taskTypeHint">Subtarea</small>}</span></Link></td><td><Link className="workTableLink" href={`/projects/${task.proyecto.id}?tab=tasks`}>{task.proyecto.nombre}</Link></td><td><span className="secondaryCell">{task.responsableMiembro?.usuario.nombre??"Sin asignar"}</span></td><td><span className={`priorityTag priority${task.prioridad}`}>{priorities[task.prioridad]??task.prioridad}</span></td><td><span className={`statusBadge taskStatus taskStatus${task.estado}`}>{states[task.estado]??task.estado}</span></td><td><span className={`workDue ${urgency?`workDue${urgency}`:""}`}>{taskUrgencyLabel(task,new Date())}</span></td></tr>})}</tbody></table></div>:<div className="empty premiumEmpty"><UiIcon name="tasks" size={30}/><h2>No hay tareas en esta vista</h2><p>Consulta el resto de tus proyectos o modifica los filtros.</p><Link className="btn btnSecondary" href="/projects">Ir a proyectos</Link></div>}
      {data.length>0&&<footer className="premiumPagination"><span>Mostrando {((meta.page-1)*meta.pageSize)+1}–{Math.min(meta.page*meta.pageSize,meta.total)} de {meta.total}</span><div>{meta.page>1&&<Link href={url(meta.page-1)}>‹</Link>}<span className="current">{meta.page}</span>{meta.page<meta.totalPages&&<Link href={url(meta.page+1)}>›</Link>}</div></footer>}
    </section>
  </AppShell>;
}
