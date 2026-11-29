import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "../../../components/app-shell";
import { PageHeader } from "../../../components/page-header";
import { ApiError, getAllTasks, getMe, getProject, getTask } from "../../../../lib/api";
import {
  addTaskCollaborator, addTaskDependency, removeTaskCollaborator,
  removeTaskDependency, updateTaskContent, updateTaskResponsible, updateTaskSchedule,
} from "../../actions";

const priorities: Record<string,string> = { LOW:"Baja", MEDIUM:"Media", HIGH:"Alta", URGENT:"Urgente" };
const isoDay = (value:string|null|undefined) => value?.slice(0,10) ?? "";

export default async function EditTaskPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{message?:string;error?:string}>}) {
  const [{id},query,user] = await Promise.all([params,searchParams,getMe()]);
  let task;
  try { task = await getTask(id); } catch (error) { if (error instanceof ApiError && [403, 404].includes(error.status)) redirect(`/tasks?error=${encodeURIComponent("La tarea solicitada no está disponible.")}`); throw error; }
  const isAdmin=user.roles.includes("ADMIN");
  const isResponsible=task.responsableMiembro?.usuario.id===user.id;
  const isProjectResponsible=task.proyecto.responsableId===user.id;
  const canContent=isAdmin||isResponsible;
  const canPlan=isAdmin||isProjectResponsible;
  const canManageRelations=canPlan;
  if (!canContent && !canPlan) redirect(`/tasks/${encodeURIComponent(id)}?error=${encodeURIComponent("No tienes permiso para editar esta tarea.")}`);

  const project=await getProject(task.proyecto.id);
  const members=project.miembros.map(item=>item.usuario);
  const assigned=task.responsableMiembro?.usuario.id??"";
  const collaborators=new Set(task.colaboradores.map(item=>item.usuario.id));
  const candidates=members.filter(member=>member.id!==assigned&&!collaborators.has(member.id));
  const dependencies=new Set(task.dependeDe.map(item=>item.dependeDe.id));
  const projectTasks=canManageRelations ? await (async()=>{
    const first=await getAllTasks({projectId:task.proyecto.id,pageSize:100});
    const all=[...first.data];
    for(let page=2;page<=first.meta.totalPages;page++) {
      const next=await getAllTasks({projectId:task.proyecto.id,pageSize:100,page});
      all.push(...next.data);
    }
    return all;
  })() : [];
  const predecessorOptions=projectTasks.filter(item=>item.id!==id&&!dependencies.has(item.id));

  return <AppShell>
    <PageHeader eyebrow={`${project.nombre} · Tareas`} title="Editar tarea" description={`${task.titulo} · Las acciones están restringidas según tus permisos.`} action={<Link className="btn btnSecondary" href={`/tasks/${id}`}>Volver al detalle</Link>} />
    {query.message&&<p className="notice routeFlashFallbackV6" role="status">{query.message}</p>}
    {query.error&&<p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}
    <div className="detailGrid taskEditGridV7">
      {canContent&&<section className="card formCard"><h2>Contenido y prioridad</h2><form action={updateTaskContent.bind(null,id)}><div className="formGrid"><label className="fieldGroup">Título<input className="field" name="titulo" required minLength={1} maxLength={160} defaultValue={task.titulo}/></label><label className="fieldGroup">Prioridad<select className="field" name="prioridad" defaultValue={task.prioridad}>{Object.entries(priorities).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label className="fieldGroup">Descripción<textarea className="field" name="descripcion" maxLength={5000} rows={5} defaultValue={task.descripcion??""}/></label></div><div className="actions"><button className="btn" type="submit">Guardar contenido</button></div></form></section>}
      {canPlan&&<section className="card formCard"><h2>Fechas de planificación</h2><p className="muted small">El servidor comprueba los límites del proyecto y conserva la auditoría.</p><form action={updateTaskSchedule.bind(null,id)}><div className="formGrid"><label className="fieldGroup">Inicio<input className="field" name="fechaInicio" type="date" defaultValue={isoDay(task.fechaInicio)}/></label><label className="fieldGroup">Fin estimado<input className="field" name="fechaFinEstimada" type="date" defaultValue={isoDay(task.fechaFinEstimada)}/></label><label className="fieldGroup">Fecha límite<input className="field" name="fechaLimite" type="date" defaultValue={isoDay(task.fechaLimite)}/></label></div><div className="actions"><button className="btn" type="submit">Guardar fechas</button></div></form></section>}
      {isAdmin&&<section className="card formCard"><h2>Responsable único</h2><form action={updateTaskResponsible.bind(null,id)}><label className="fieldGroup">Responsable<select className="field" name="responsableId" defaultValue={assigned}><option value="">Sin asignar</option>{members.filter(member=>!collaborators.has(member.id)||member.id===assigned).map(member=><option key={member.id} value={member.id}>{member.nombre}</option>)}</select></label><div className="actions"><button className="btn" type="submit">Actualizar responsable</button></div></form></section>}
      {canManageRelations&&<section className="card formCard"><h2>Colaboradores</h2>{task.colaboradores.length?<ul className="simpleList">{task.colaboradores.map(item=><li key={item.usuario.id}><span>{item.usuario.nombre}</span><form action={removeTaskCollaborator.bind(null,id,item.usuario.id)}><button className="btn btnSecondary" type="submit" aria-label={`Retirar a ${item.usuario.nombre}`}>Retirar</button></form></li>)}</ul>:<p className="muted">Sin colaboradores.</p>}<form action={addTaskCollaborator.bind(null,id)}><label className="fieldGroup">Agregar integrante<select name="usuarioId" className="field" required defaultValue=""><option value="" disabled>Selecciona un integrante activo</option>{candidates.map(member=><option key={member.id} value={member.id}>{member.nombre}</option>)}</select></label><div className="actions"><button className="btn" type="submit" disabled={!candidates.length}>Agregar colaborador</button></div></form></section>}
      {canManageRelations&&<section className="card formCard"><h2>Dependencias</h2><p className="muted small">La API rechaza ciclos y relaciones con otros proyectos.</p>{task.dependeDe.length?<ul className="simpleList">{task.dependeDe.map(item=><li key={item.dependeDe.id}><Link href={`/tasks/${item.dependeDe.id}`}>{item.dependeDe.titulo}</Link><form action={removeTaskDependency.bind(null,id,item.dependeDe.id)}><button className="btn btnSecondary" type="submit" aria-label={`Eliminar dependencia de ${item.dependeDe.titulo}`}>Eliminar</button></form></li>)}</ul>:<p className="muted">No depende de otras tareas.</p>}<form action={addTaskDependency.bind(null,id)}><label className="fieldGroup">Tarea predecesora<select className="field" name="dependeDeId" required defaultValue=""><option value="" disabled>Selecciona una tarea del proyecto</option>{predecessorOptions.map(item=><option key={item.id} value={item.id}>{item.titulo}</option>)}</select></label><div className="actions"><button className="btn" type="submit" disabled={!predecessorOptions.length}>Agregar dependencia</button></div></form></section>}
    </div>
    <section className="card tableCard"><h2>Subtareas</h2><p className="muted">La creación está disponible para ADMIN o el responsable principal del proyecto.</p>{task.subtareas.length?<ul className="simpleList">{task.subtareas.map(item=><li key={item.id}><Link href={`/tasks/${item.id}`}>{item.titulo}</Link></li>)}</ul>:<p className="muted">Esta tarea no tiene subtareas.</p>}{canPlan&&<Link className="btn" href={`/tasks/new?projectId=${encodeURIComponent(project.id)}&parentId=${encodeURIComponent(id)}`}>Crear subtarea</Link>}</section>
  </AppShell>;
}
