import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "../../components/app-shell";
import { UiIcon } from "../../components/ui-icon";
import { ApiError, getMe, getTask, getTaskChat, getTaskEvidence } from "../../../lib/api";
import { RealtimeChat } from "../../components/realtime-chat";
import { taskStatusLabels } from "../../../lib/status-labels";
import { TaskWorkspaceTabs, type TaskWorkspacePanel } from "./task-workspace-tabs";
import { createChecklistItem, createTaskComment, toggleChecklistItem, updateTaskState, uploadTaskEvidence } from "../actions";

const priorities:Record<string,string>={LOW:"Baja",MEDIUM:"Media",HIGH:"Alta",URGENT:"Urgente"};
const formatDate=(value:string|null|undefined)=>value?new Intl.DateTimeFormat("es-MX",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(value)):"Sin definir";

export default async function TaskDetailPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{message?:string;error?:string}>}) {
  const [{id},query,user]=await Promise.all([params,searchParams,getMe()]);
  let task;
  try {task=await getTask(id);} catch(error){
    if(error instanceof ApiError&&[403,404].includes(error.status))redirect(`/tasks?error=${encodeURIComponent("La tarea solicitada no está disponible.")}`);
    throw error;
  }
  const isAdmin=user.roles.includes("ADMIN");
  const isResponsible=task.responsableMiembro?.usuario.id===user.id;
  const isProjectLead=task.proyecto.responsableId===user.id;
  const collaborator=task.colaboradores.some(item=>item.usuario.id===user.id);
  const canEdit=isAdmin||isResponsible||isProjectLead;
  const canState=canEdit;
  const canComment=canState||collaborator;
  const canTaskChat=isAdmin||isResponsible||collaborator;
  const canManageRelations=isAdmin||isProjectLead;
  const [chat,evidence]=await Promise.all([canTaskChat?getTaskChat(id):Promise.resolve({data:[]}),getTaskEvidence(id)]);
  const socketUrl=process.env.API_SOCKET_URL??new URL(process.env.API_BASE_URL!).origin;
  const completedSubtasks=task.subtareas.filter(item=>item.estado==="COMPLETED").length;
  const completedChecklist=task.checklist.filter(item=>item.completado).length;

  const panels:TaskWorkspacePanel[]=[
    {id:"description",label:"Descripción",content:<div className="approvedTaskDescription"><div className="approvedTaskPanelHeading"><div><span className="detailLabel">Alcance registrado</span><h2>Descripción de la tarea</h2></div>{canEdit&&<Link className="btn btnSecondary" href={`/tasks/${id}/edit`}>Editar contenido</Link>}</div><p>{task.descripcion||"Sin descripción registrada."}</p>{canState&&<form action={updateTaskState.bind(null,id)} className="approvedInlineForm"><label>Estado<select className="field" name="estado" defaultValue={task.estado}>{Object.entries(taskStatusLabels).filter(([key])=>key!=="LEGACY_BLOCKED").map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><button className="btn" type="submit">Actualizar estado</button></form>}</div>},
    {id:"checklist",label:"Checklist",count:task.checklist.length,content:<div><div className="approvedTaskPanelHeading"><div><span className="detailLabel">Pasos de verificación</span><h2>Checklist</h2></div><span className="approvedPanelCount">{completedChecklist} de {task.checklist.length}</span></div>{task.checklist.length?<ul className="approvedTaskList">{task.checklist.map(item=><li key={item.id}><span className={`approvedCheckMark${item.completado?" complete":""}`}><UiIcon name="check" size={14}/></span><div><strong>{item.contenido}</strong><small>Propietario: {item.propietario.nombre}</small></div>{(isAdmin||item.propietario.id===user.id)&&<form action={toggleChecklistItem.bind(null,id,item.id,!item.completado)}><button className="btn btnSecondary" type="submit">{item.completado?"Reabrir":"Completar"}</button></form>}</li>)}</ul>:<p className="approvedMuted">Sin elementos.</p>}{(isResponsible||collaborator)&&<form action={createChecklistItem.bind(null,id)} className="approvedInlineForm"><label><span className="srOnly">Nuevo elemento</span><input className="field" name="contenido" maxLength={500} required placeholder="Nuevo elemento propio"/></label><button className="btn" type="submit">Agregar</button></form>}</div>},
    {id:"comments",label:"Comentarios",count:task.comentarios.length,content:<div><div className="approvedTaskPanelHeading"><div><span className="detailLabel">Conversación registrada</span><h2>Comentarios</h2></div></div>{task.comentarios.length?<ul className="approvedCommentList">{task.comentarios.map(item=><li key={item.id}><span>{item.autor.nombre.slice(0,2).toUpperCase()}</span><div><strong>{item.autor.nombre}</strong><time>{new Date(item.createdAt).toLocaleString("es-MX")}</time><p>{item.contenido}</p></div></li>)}</ul>:<p className="approvedMuted">Sin comentarios.</p>}{canComment&&<form action={createTaskComment.bind(null,id)} className="approvedCommentForm"><label><span className="srOnly">Nuevo comentario</span><textarea className="field" name="contenido" maxLength={5000} required rows={3} placeholder="Escribe un comentario"/></label><button className="btn" type="submit">Comentar</button></form>}</div>},
    {id:"chat",label:"Chat",content:canTaskChat?<RealtimeChat socketUrl={socketUrl} room={{scope:"TASK",taskId:id}} initialMessages={chat.data} userId={user.id} title="Chat de tarea"/>:<div className="approvedEmpty approvedTaskEmpty"><span><UiIcon name="chat" size={24}/></span><h2>Chat restringido</h2><p>Solo el responsable, sus colaboradores y los administradores pueden acceder.</p></div>},
    {id:"evidence",label:"Evidencias",count:evidence.data.length,content:<div><div className="approvedTaskPanelHeading"><div><span className="detailLabel">Archivos privados</span><h2>Evidencias</h2></div></div>{evidence.data.length?<ul className="approvedEvidenceList">{evidence.data.map(item=><li key={item.id}><span className="approvedFileIcon"><UiIcon name="folder" size={16}/></span><div><strong>{item.archivo.nombreOriginal}</strong><small>{item.autor.nombre} · {Math.max(1,Math.ceil(Number(item.archivo.tamanoBytes)/1024))} KB{item.descripcion?` · ${item.descripcion}`:""}</small></div><a className="btn btnSecondary" href={`/api/task-evidence/${id}/${item.id}`}>Descargar</a></li>)}</ul>:<p className="approvedMuted">Sin evidencias adjuntas.</p>}{canTaskChat&&<form action={uploadTaskEvidence.bind(null,id)} className="approvedEvidenceForm"><label>Archivo (máximo 10 MB)<input className="field" type="file" name="file" required accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.txt"/></label><label>Descripción opcional<input className="field" name="descripcion" maxLength={1000}/></label><button className="btn" type="submit">Adjuntar evidencia</button></form>}</div>},
  ];

  return <AppShell><div className="approvedTaskDetail">
    <header className="approvedTaskHero"><div className="approvedTaskTitle"><Link href={`/projects/${task.proyecto.id}?tab=tasks`}>← Volver a {task.proyecto.nombre}</Link><div><span className="approvedTaskTitleIcon"><UiIcon name="tasks" size={21}/></span><div><small>{task.parentId?"Subtarea":"Tarea principal"}</small><h1>{task.titulo}</h1><p>Proyecto: {task.proyecto.nombre}</p></div></div><div className="approvedTaskBadges"><span className={`statusBadge taskStatus taskStatus${task.estado}`}>{taskStatusLabels[task.estado]??task.estado}</span><span className={`priorityTag priority${task.prioridad}`}>{priorities[task.prioridad]??task.prioridad}</span></div></div><div className="actions">{canEdit&&<Link className="btn btnSecondary" href={`/tasks/${id}/edit`}>Editar</Link>}{canState&&<a className="btn" href="#task-tab-description">Cambiar estado</a>}</div></header>
    {query.message&&<p className="notice routeFlashFallbackV6" role="status">{query.message}</p>}
    {query.error&&<p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}
    <div className="approvedTaskColumns">
      <TaskWorkspaceTabs panels={panels}/>
      <aside className="approvedTaskContext" aria-label="Información contextual de la tarea">
        <section><h2>Información de la tarea</h2><dl className="approvedTaskFacts"><div><dt><UiIcon name="users" size={15}/>Responsable</dt><dd>{task.responsableMiembro?.usuario.nombre??"Sin asignar"}</dd></div><div><dt><UiIcon name="users" size={15}/>Colaboradores</dt><dd>{task.colaboradores.length?task.colaboradores.map(item=>item.usuario.nombre).join(", "):"Sin colaboradores"}</dd></div><div><dt><UiIcon name="tasks" size={15}/>Estado</dt><dd><span className={`statusBadge taskStatus taskStatus${task.estado}`}>{taskStatusLabels[task.estado]??task.estado}</span></dd></div><div><dt><UiIcon name="calendar" size={15}/>Fechas</dt><dd>Inicio: {formatDate(task.fechaInicio)}<br/>Fin: {formatDate(task.fechaFinEstimada)}</dd></div></dl></section>
        <section className="approvedContextSection"><div className="approvedContextHeading"><h3>Subtareas</h3>{canManageRelations&&<Link href={`/tasks/new?projectId=${task.proyecto.id}&parentId=${id}`}>Crear</Link>}</div>{task.subtareas.length?<ul>{task.subtareas.map(item=><li key={item.id}><Link href={`/tasks/${item.id}`}>{item.titulo}</Link><span>{taskStatusLabels[item.estado]??item.estado}</span></li>)}</ul>:<p>Sin subtareas registradas.</p>}</section>
        <section className="approvedContextSection"><div className="approvedContextHeading"><h3>Dependencias</h3>{canManageRelations&&<Link href={`/tasks/${id}/edit`}>Administrar</Link>}</div>{task.dependeDe.length?<ul>{task.dependeDe.map(item=><li key={item.dependeDe.id}><Link href={`/tasks/${item.dependeDe.id}`}>{item.dependeDe.titulo}</Link><span>{taskStatusLabels[item.dependeDe.estado]??item.dependeDe.estado}</span></li>)}</ul>:<p>Sin dependencias.</p>}</section>
        <section className="approvedTaskSummary"><h3>Resumen</h3><div><article><UiIcon name="check" size={18}/><strong>{completedChecklist}/{task.checklist.length}</strong><small>Checklist</small></article><article><UiIcon name="tasks" size={18}/><strong>{completedSubtasks}/{task.subtareas.length}</strong><small>Subtareas</small></article><article><UiIcon name="chat" size={18}/><strong>{task.comentarios.length}</strong><small>Comentarios</small></article><article><UiIcon name="folder" size={18}/><strong>{evidence.data.length}</strong><small>Archivos</small></article></div></section>
      </aside>
    </div>
  </div></AppShell>;
}
