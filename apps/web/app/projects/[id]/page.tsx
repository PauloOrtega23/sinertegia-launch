import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "../../components/app-shell";
import { UiIcon } from "../../components/ui-icon";
import { ApiError, getAllTasks, getMe, getProject, getReports, getUserOptions, type Task } from "../../../lib/api";
import { addProjectMember, archiveProject, changeProjectResponsible, removeProjectMember, updateGanttDates } from "../actions";
import { KanbanBoard } from "./kanban-board";
import { ProjectTaskTree } from "./project-task-tree";

const projectStates: Record<string, string> = { DRAFT: "Borrador", PLANNED: "Pendiente", ACTIVE: "En progreso", ON_HOLD: "Pausado", COMPLETED: "Finalizado", CANCELLED: "Cancelado" };
const tabs = [["overview", "Resumen", "projects"], ["tasks", "Tareas", "tasks"], ["kanban", "Kanban", "tasks"], ["gantt", "Gantt", "calendar"], ["chat", "Chat", "chat"], ["reports", "Reportes", "reports"]] as const;
type Tab = typeof tabs[number][0];

function dateLabel(value: string | null | undefined) {
  return value ? new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value)) : "Sin fecha";
}

function Gantt({ projectId, tasks, projectStart, projectEnd, canPlan }: { projectId:string;tasks: Task[]; projectStart: string | null; projectEnd: string | null;canPlan:boolean }) {
  const undated = tasks.filter(task=>!task.fechaInicio&&!task.fechaFinEstimada);
  const dated = tasks.filter(task => task.fechaInicio || task.fechaFinEstimada).sort((a,b)=>Number(Boolean(a.parentId))-Number(Boolean(b.parentId)) || new Date(a.fechaInicio??a.fechaFinEstimada!).getTime()-new Date(b.fechaInicio??b.fechaFinEstimada!).getTime());
  if (!dated.length) return <section className="ganttWorkspaceV4" aria-label="Cronograma Gantt del proyecto"><header className="ganttIntroV4"><div><span className="detailLabel">Planeación temporal</span><h2>Tareas sin fechas programadas</h2><p>El diagrama necesita fechas reales para dibujar duraciones. No se muestran barras inventadas.</p></div></header><div className="ganttUnscheduledV5"><h3>Tareas por programar</h3><ul>{undated.map(task=><li key={task.id}><Link href={`/tasks/${task.id}`}>{task.titulo}</Link><span>{task.responsableMiembro?.usuario.nombre??"Sin responsable"}</span></li>)}</ul></div></section>;
  const timestamps = [projectStart, projectEnd, ...dated.flatMap(task => [task.fechaInicio, task.fechaFinEstimada])].filter(Boolean).map(value => new Date(value!).getTime());
  if (!timestamps.length) return <div className="workspaceEmpty"><UiIcon name="calendar" size={34}/><h2>Aún no hay fechas para construir el cronograma</h2><p>Agrega inicio y fin estimado a las tareas desde su detalle. No se dibujan duraciones ficticias.</p></div>;
  const start = Math.min(...timestamps);
  const end = Math.max(...timestamps, start + 86_400_000);
  const span = Math.max(86_400_000, end - start);
  const markerCount = 6;
  const today = Date.now();
  const todayPosition = today >= start && today <= end ? (today-start)/span*100 : null;
  const dependencies = tasks.filter(task=>Boolean(task.dependeDe?.length)).length;
  const timelineMarkers = Array.from({length:markerCount},(_,index)=>({position:index/(markerCount-1)*100,date:new Date(start + span*index/(markerCount-1)).toISOString()}));
  return <section className="ganttWorkspaceV4" aria-label="Cronograma Gantt del proyecto">
    <header className="ganttIntroV4"><div><span className="detailLabel">Planeación temporal</span><h2>Cronograma Gantt</h2><p>Fechas reales y dependencias de las tareas. Las barras indican periodos, no avance parcial.</p></div><span className="ganttRangeV4">{dateLabel(new Date(start).toISOString())} — {dateLabel(new Date(end).toISOString())}</span></header>
    <div className="ganttSummaryV5" aria-label="Cobertura del cronograma"><div><strong>{dated.length}</strong><span>Con fechas</span></div><div><strong>{tasks.length-dated.length}</strong><span>Sin programar</span></div><div><strong>{dependencies}</strong><span>Con dependencias</span></div></div>
    <div className="ganttTableScrollV4"><div className="ganttTableV4">
      <div className="ganttAxisV4"><strong>Tarea y responsable</strong><div className="ganttAxisDatesV4">{timelineMarkers.map((tick,index)=><span key={index} style={{left:`${tick.position}%`}}>{dateLabel(tick.date)}</span>)}</div><strong>Dependencias y fechas</strong></div>
      {dated.map(task => {
        const taskStart = new Date(task.fechaInicio ?? task.fechaFinEstimada!).getTime();
        const taskEnd = new Date(task.fechaFinEstimada ?? task.fechaInicio!).getTime();
        const left = Math.max(0, ((taskStart - start) / span) * 100);
        const width = Math.max(2.5, ((Math.max(taskStart, taskEnd) - taskStart + 86_400_000) / span) * 100);
        return <article className="ganttRowV4" key={task.id}>
          <div className="ganttTaskNameV4"><Link href={`/tasks/${task.id}`}>{task.titulo}</Link><small>{task.parentId?"Subtarea · ":""}{task.responsableMiembro?.usuario.nombre ?? "Sin responsable"}</small></div>
          <div className="ganttTrackV4" role="img" aria-label={`${task.titulo}: ${dateLabel(task.fechaInicio)} a ${dateLabel(task.fechaFinEstimada)}`}>
            {timelineMarkers.map((tick,index)=><i key={index} className="ganttTickV4" style={{left:`${tick.position}%`}} aria-hidden="true"/>)}
            {todayPosition!==null&&<i className="ganttTodayLineV5" style={{left:`${todayPosition}%`}} aria-label="Hoy"/>}
            <span className={`ganttBarV4 taskStatus${task.estado}`} style={{left:`${left}%`,width:`${Math.min(width,100-left)}%`}} title={`${dateLabel(task.fechaInicio)} – ${dateLabel(task.fechaFinEstimada)}`}/>
          </div>
          <div className="ganttLinksV4"><span className={`ganttStatusV5 taskStatus${task.estado}`}>{({PENDING:"Pendiente",ASSIGNED:"Asignada",IN_PROGRESS:"En proceso",PAUSED:"Pausada",IN_REVIEW:"En revisión",COMPLETED:"Completada",CANCELLED:"Cancelada"} as Record<string,string>)[task.estado]??task.estado}</span>
            {task.dependeDe?.length?<div className="ganttDependenciesV5"><strong>Depende de</strong>{task.dependeDe.map(dep=><Link href={`/tasks/${dep.dependeDe.id}`} key={dep.dependeDe.id} title={dep.dependeDe.titulo}>{dep.dependeDe.titulo}</Link>)}</div>:<small className="ganttNoDependencyV5">Sin dependencias previas</small>}
            {canPlan&&<details className="ganttEditDatesV5"><summary>Editar fechas</summary><form action={updateGanttDates.bind(null,projectId,task.id)} className="ganttDateForm"><label>Inicio<input aria-label={`Inicio de ${task.titulo}`} type="date" name="fechaInicio" defaultValue={task.fechaInicio?.slice(0,10)??""}/></label><label>Fin<input aria-label={`Fin de ${task.titulo}`} type="date" name="fechaFinEstimada" defaultValue={task.fechaFinEstimada?.slice(0,10)??""}/></label><button type="submit">Guardar fechas</button></form></details>}
          </div>
        </article>;
      })}
    </div></div>
    {undated.length>0&&<div className="ganttUnscheduledV5"><h3>{undated.length} tareas sin fechas</h3><p>Estas tareas no aparecen en la línea de tiempo hasta que se programen.</p><ul>{undated.slice(0,12).map(task=><li key={task.id}><Link href={`/tasks/${task.id}`}>{task.titulo}</Link><span>{task.responsableMiembro?.usuario.nombre??"Sin responsable"}</span></li>)}</ul>{undated.length>12&&<p>Y {undated.length-12} tareas más. Consulta la pestaña Tareas.</p>}</div>}
  </section>;
}

export default async function ProjectDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; message?: string; error?: string }> }) {
  const [{ id }, query, user] = await Promise.all([params, searchParams, getMe()]);
  let project; try { project = await getProject(id); } catch (error) { if (error instanceof ApiError && [403, 404].includes(error.status)) redirect(`/projects?error=${encodeURIComponent("El proyecto solicitado no está disponible.")}`); throw error; }
  const isAdmin = user.roles.includes("ADMIN"); const isResponsible = project.responsableMiembro?.usuario.id === user.id; const tab: Tab = tabs.some(([value]) => value === query.tab) ? query.tab as Tab : "tasks";
  const [firstTaskPage, options] = await Promise.all([getAllTasks({ projectId: id, pageSize: 100 }), isAdmin ? getUserOptions() : Promise.resolve({ data: [] })]);
  const tasks=[...firstTaskPage.data];
  for(let page=2;page<=firstTaskPage.meta.totalPages;page++) {const next=await getAllTasks({projectId:id,pageSize:100,page});tasks.push(...next.data);}

  const projectReport = tab === "reports" ? await getReports({projectId:id}) : null;
  const memberIds = new Set(project.miembros.map(member => member.usuario.id)); const candidates = options.data.filter(option => !memberIds.has(option.id));
  return <AppShell><div className="projectWorkspaceV4"><header className="projectWorkspaceHeader"><div><div className="kicker">{project.cliente.nombre} · Espacio de proyecto</div><h1>{project.nombre}</h1><p>{project.descripcion || "Sin descripción registrada."}</p><div className="workspaceMeta"><span className={`statusBadge projectStatus projectStatus${project.estado}`}>{projectStates[project.estado] ?? project.estado}</span><span><UiIcon name="users" size={15}/>{project.miembros.length} integrantes</span><span><UiIcon name="calendar" size={15}/>{dateLabel(project.fechaInicio)} – {dateLabel(project.fechaFinEstimada)}</span></div></div><div className="actions"><Link className="btn btnSecondary" href="/projects">Proyectos</Link>{(isAdmin || isResponsible) && <Link className="btn" href={`/tasks/new?projectId=${project.id}`}>Nueva tarea</Link>}{isAdmin && <Link className="btn btnSecondary" href={`/projects/${project.id}/edit`}>Editar</Link>}</div></header>
    {query.message && <p className="notice routeFlashFallbackV6" role="status">{query.message}</p>}{query.error && <p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}
    <nav className="workspaceTabs" aria-label="Secciones del proyecto"><span className="workspaceTabsLabel">ESPACIO DEL PROYECTO</span>{tabs.map(([value, label, icon]) => <Link key={value} className={tab === value ? "active" : ""} href={`/projects/${id}?tab=${value}`}><UiIcon name={icon}/>{label}</Link>)}</nav>
    {tab === "overview" && <div className="workspaceOverview"><section className="workspaceStats"><article><span>Tareas</span><strong>{project._count.tareas}</strong><Link href={`/projects/${project.id}?tab=tasks`}>Ver tareas</Link></article><article><span>Entregables</span><strong>{project._count.entregables}</strong><span className="muted small">Módulo en desarrollo</span></article><article><span>Eventos</span><strong>{project._count.eventos}</strong><span className="muted small">Próximamente en Agenda</span></article></section><section className="card workspaceTeam"><div className="sectionHeader"><div><span className="detailLabel">Equipo</span><h2>Integrantes activos</h2></div><span className="pill">Responsable único</span></div><ul className="simpleList">{project.miembros.map(member => <li key={member.usuario.id}><span><strong>{member.usuario.nombre}</strong><br/><span className="muted small">{member.usuario.correo}</span></span><div className="teamActions">{member.usuario.id === project.responsableMiembro?.usuario.id ? <span className="pill">RESPONSABLE</span> : isAdmin && <form action={removeProjectMember.bind(null, project.id, member.usuario.id)}><button className="textDanger" type="submit">Retirar</button></form>}</div></li>)}</ul>{isAdmin && <div className="teamManagement"><form action={addProjectMember.bind(null, project.id)}><label><span>Agregar integrante</span><select name="usuarioId" required defaultValue=""><option value="" disabled>Selecciona un usuario</option>{candidates.map(option => <option key={option.id} value={option.id}>{option.nombre} · {option.correo}</option>)}</select></label><button className="btn" type="submit" disabled={!candidates.length}>Agregar</button></form><form action={changeProjectResponsible.bind(null, project.id)}><label><span>Cambiar responsable</span><select name="usuarioId" required defaultValue={project.responsableMiembro?.usuario.id}>{project.miembros.map(member => <option key={member.usuario.id} value={member.usuario.id}>{member.usuario.nombre}</option>)}</select></label><button className="btn btnSecondary" type="submit">Actualizar</button></form></div>}</section>{isAdmin && !project.archivedAt && <section className="card statusAction"><h2>Archivar proyecto</h2><p className="muted">Se ocultará de los proyectos actuales conservando historial y relaciones.</p><form action={archiveProject.bind(null, project.id)}><button className="btn btnDanger" type="submit">Archivar proyecto</button></form></section>}</div>}
    {tab === "tasks" && <ProjectTaskTree tasks={tasks} projectId={id} canCreate={isAdmin||isResponsible}/>}
    {tab === "kanban" && <KanbanBoard initialTasks={tasks} canPlan={isAdmin || isResponsible}/>} {tab === "gantt" && <Gantt projectId={project.id} tasks={tasks} projectStart={project.fechaInicio} projectEnd={project.fechaFinEstimada} canPlan={isAdmin||isResponsible}/>} {tab === "chat" && <section className="directorySurface"><div className="sectionHeader"><div><span className="detailLabel">Conversaciones autorizadas</span><h2>Chats de tareas</h2></div><Link className="btn btnSecondary" href="/chat">Chat general</Link></div>{tasks.filter(task=>isAdmin||task.responsableMiembro?.usuario.id===user.id||task.colaboradores?.some(item=>item.usuario.id===user.id)).length?<ul className="simpleList">{tasks.filter(task=>isAdmin||task.responsableMiembro?.usuario.id===user.id||task.colaboradores?.some(item=>item.usuario.id===user.id)).map(task=><li key={task.id}><span><strong>{task.titulo}</strong><br/><span className="muted small">{task.responsableMiembro?.usuario.nombre??"Sin responsable"}</span></span><Link className="btn btnSecondary" href={`/tasks/${task.id}#chat`}>Abrir chat</Link></li>)}</ul>:<p className="muted">No participas en chats de tareas de este proyecto.</p>}</section>} {tab === "reports" && projectReport && <section className="directorySurface"><div className="sectionHeader"><div><span className="detailLabel">Datos reales del proyecto</span><h2>Resumen autorizado</h2></div><Link className="btn" href={`/reports?projectId=${id}`}>Abrir reporte y exportar</Link></div><div className="reportMetrics"><article><span>Tareas</span><strong>{projectReport.summary.tasks}</strong></article><article><span>Completadas</span><strong>{projectReport.summary.completedTasks}</strong></article><article><span>Vencidas</span><strong>{projectReport.summary.overdueTasks}</strong></article><article><span>Solicitudes del periodo</span><strong>{projectReport.summary.requests}</strong></article><article><span>Contribuciones</span><strong>{projectReport.summary.contributions}</strong></article></div></section>}
  </div></AppShell>;
}
