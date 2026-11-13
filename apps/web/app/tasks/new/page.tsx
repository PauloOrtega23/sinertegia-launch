import Link from "next/link";
import { AppShell } from "../../components/app-shell";
import { PageHeader } from "../../components/page-header";
import { ApiError, getMe, getProject, getProjects, getTask } from "../../../lib/api";
import { createTask } from "../actions";
import { TaskForm } from "../task-form";

export default async function NewTaskPage({searchParams}:{searchParams:Promise<{projectId?:string;parentId?:string;error?:string}>}){
  const query=await searchParams;
  const [user,firstPage]=await Promise.all([getMe(),getProjects()]);
  const projects=[...firstPage.data];
  for(let page=2;page<=firstPage.meta.totalPages;page++){const next=await getProjects({page});projects.push(...next.data);}
  const permitted=projects.filter(item=>user.roles.includes("ADMIN")||item.responsable?.id===user.id);
  const selected=permitted.find(item=>item.id===query.projectId);
  const project=selected?await getProject(selected.id):null;
  let parent=null;
  if(project&&query.parentId){try{parent=await getTask(query.parentId);}catch(error){if(!(error instanceof ApiError&&[400,403,404].includes(error.status)))throw error;}}
  const validParent=parent?.proyecto.id===project?.id?parent:null;
  const back=project?`/projects/${project.id}?tab=tasks`:"/projects";
  return <AppShell>
    <PageHeader eyebrow={`${project?.nombre??"Proyectos"} / Tareas`} title={validParent?"Crear subtarea":"Nueva tarea"} description={project?"La tarea quedará asociada automáticamente a este proyecto.":"Primero elige el proyecto donde organizarás este trabajo."} action={<Link className="btn btnSecondary" href={back}>Cancelar y volver</Link>} />
    {query.error&&<p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}
    {!project&&<section className="card formCard taskCreateChooser"><h2>1. Selecciona un proyecto</h2><p className="muted">Solo aparecen los proyectos donde puedes crear tareas.</p><form method="GET" className="formGrid"><label className="fieldGroup">Proyecto<select className="field" required name="projectId" defaultValue=""><option value="" disabled>Elige un proyecto</option>{permitted.map(item=><option key={item.id} value={item.id}>{item.nombre} · {item.cliente.nombre}</option>)}</select></label><div className="actions"><button className="btn" type="submit" disabled={!permitted.length}>Continuar</button></div></form>{!permitted.length&&<p role="status" className="notice noticeError">No tienes proyectos donde puedas crear tareas. Solicita ser responsable principal o accede con ADMIN.</p>}</section>}
    {query.projectId&&!project&&<p className="notice noticeError" role="alert">El proyecto seleccionado no existe o no tienes permisos para crear tareas en él.</p>}
    {query.parentId&&!validParent&&<p className="notice noticeError" role="alert">La subtarea indicada no pertenece a este proyecto o no está accesible.</p>}
    {project&&(!query.parentId||validParent)&&<section className="taskFormSurface"><div className="taskFormContext"><span className="detailLabel">Proyecto seleccionado</span><strong>{project.nombre}</strong><small>Cliente: {project.cliente.nombre}</small>{validParent&&<p>Subtarea de <Link href={`/tasks/${validParent.id}`}>{validParent.titulo}</Link></p>}</div><TaskForm project={project} action={createTask} parentId={validParent?.id} parentTitle={validParent?.titulo}/></section>}
  </AppShell>;
}
