import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "../../components/app-shell";
import { EqualHeightGrid } from "../../components/equal-height-grid";
import { UiIcon } from "../../components/ui-icon";
import { ApiError, getMe, getTask, getTaskChat, getTaskEvidence } from "../../../lib/api";
import { RealtimeChat } from "../../components/realtime-chat";
import {
  createChecklistItem,
  createTaskComment,
  toggleChecklistItem,
  updateTaskState,
  uploadTaskEvidence,
} from "../actions";

const states: Record<string, string> = {
  PENDING: "Pendiente",
  ASSIGNED: "Asignada",
  IN_PROGRESS: "En proceso",
  PAUSED: "Pausada",
  IN_REVIEW: "En revisión",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
  LEGACY_BLOCKED: "Bloqueada (legado)",
};
export default async function TaskDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const [{ id }, query, user] = await Promise.all([
    params,
    searchParams,
    getMe(),
  ]);
  let task;
  try {
    task = await getTask(id);
  } catch (error) {
    // A non-member must not be able to distinguish an existing task from a
    // missing one. The API intentionally answers 403 for project outsiders;
    // both cases return to the authorized list with the same generic message.
    if (error instanceof ApiError && [403, 404].includes(error.status)) {
      redirect(`/tasks?error=${encodeURIComponent("La tarea solicitada no está disponible.")}`);
    }
    throw error;
  }
  const canEdit = user.roles.includes("ADMIN") || task.responsableMiembro?.usuario.id === user.id || task.proyecto.responsableId === user.id;
  const collaborator = task.colaboradores.some(
    (item) => item.usuario.id === user.id,
  );
  const canState =
    user.roles.includes("ADMIN") ||
    task.responsableMiembro?.usuario.id === user.id ||
    task.proyecto.responsableId === user.id;
  const canComment = canState || collaborator;
  const canTaskChat = user.roles.includes("ADMIN") || task.responsableMiembro?.usuario.id === user.id || collaborator;
  const [chat,evidence] = await Promise.all([canTaskChat ? getTaskChat(id) : Promise.resolve({ data: [] }),getTaskEvidence(id)]);
  const socketUrl=process.env.API_SOCKET_URL??new URL(process.env.API_BASE_URL!).origin;
  const completedSubtasks = task.subtareas.filter(item => item.estado === "COMPLETED").length;
  const countSubtasks = task.subtareas.length;
  const completedChecklist = task.checklist.filter(item => item.completado).length;
  return (
    <AppShell>
      <div className="taskDetailV4">
      <header className="pageHeader taskDetailHeroV4">
        <div>
          <div className="kicker"><Link href={`/projects/${task.proyecto.id}?tab=tasks`}>{task.proyecto.nombre}</Link> / {task.parentId?"Subtarea":"Tarea principal"}</div>
          <h1>{task.titulo}</h1>
          <p className="muted">
            {task.descripcion || "Sin descripción registrada."}
          </p>
          <div className="taskHeroMetaV4" aria-label="Resumen de la tarea">
            <span className={`statusBadge taskStatus taskStatus${task.estado}`}>{states[task.estado] ?? task.estado}</span>
            <span className={`taskHeroPriorityV4 priority${task.prioridad}`}>Prioridad: {({ LOW: "Baja", MEDIUM: "Media", HIGH: "Alta", URGENT: "Urgente" } as Record<string,string>)[task.prioridad] ?? task.prioridad}</span>
            <span><UiIcon name="users" size={15}/>{task.responsableMiembro?.usuario.nombre ?? "Sin responsable"}</span>
          </div>
        </div>
        <div className="actions">{canEdit && <Link className="btn" href={`/tasks/${id}/edit`}>Editar tarea</Link>}<Link className="btn btnSecondary" href={`/projects/${task.proyecto.id}?tab=tasks`}>Volver al proyecto</Link></div>
      </header>
      {query.message && (
        <p className="notice routeFlashFallbackV6" role="status">
          {query.message}
        </p>
      )}
      {query.error && (
        <p className="notice noticeError routeFlashFallbackV6" role="alert">
          {query.error}
        </p>
      )}
      <nav className="taskJumpLinksV6" aria-label="Secciones de la tarea">
        <a href="#task-workflow"><UiIcon name="tasks" size={15}/> Estado</a>
        <a href="#task-checklist"><UiIcon name="tasks" size={15}/> Checklist</a>
        <a href="#task-subtasks"><UiIcon name="projects" size={15}/> Subtareas</a>
        <a href="#task-dependencies"><UiIcon name="clock" size={15}/> Dependencias</a>
        <a href="#task-comments"><UiIcon name="chat" size={15}/> Comentarios</a>
        <a href="#task-evidence"><UiIcon name="folder" size={15}/> Evidencias</a>
      </nav>
      <EqualHeightGrid as="section" className="taskStatsV6" ariaLabel="Avance verificable de esta tarea">
        <div className="taskStatCard"><strong>{completedSubtasks}<span> / {countSubtasks}</span></strong><small>Subtareas completadas</small></div>
        <div className="taskStatCard"><strong>{completedChecklist}<span> / {task.checklist.length}</span></strong><small>Checklist completado</small></div>
        <div className="taskStatCard"><strong>{task.dependeDe.length}</strong><small>Dependencias registradas</small></div>
        <div className="taskStatCard"><strong>{task.comentarios.length}</strong><small>Comentarios</small></div>
      </EqualHeightGrid>
      <section className="detailGrid taskDetailGridV4" aria-label="Datos principales de la tarea">
        <article className="card">
          <span className="detailLabel">Estado</span>
          <p>
            <span className={`statusBadge taskStatus taskStatus${task.estado}`}>
              {states[task.estado] ?? task.estado}
            </span>
          </p>
        </article>
        <article className="card">
          <span className="detailLabel">Responsable</span>
          <p>
            <strong>
              {task.responsableMiembro?.usuario.nombre ?? "Sin asignar"}
            </strong>
          </p>
        </article>
        <article className="card">
          <span className="detailLabel">Fechas</span>
          <p>
            {task.fechaInicio
              ? new Date(task.fechaInicio).toLocaleDateString("es-MX")
              : "Sin inicio"}{" "}
            –{" "}
            {task.fechaFinEstimada
              ? new Date(task.fechaFinEstimada).toLocaleDateString("es-MX")
              : "Sin cierre"}
          </p>
        </article>
      </section>
      <div className="taskWorkspaceGridV7">
        <div className="taskPrimaryColumnV7">
          {canState && (
        <section id="task-workflow" className="card tableCard taskStatePanelV4">
          <div className="taskSectionHeadingV4"><UiIcon name="tasks" size={19}/><div><span className="detailLabel">Flujo de trabajo</span><h2>Cambiar estado</h2></div></div>
          <form
            action={updateTaskState.bind(null, id)}
            className="actions"
            style={{ marginTop: 14 }}
          >
            <select className="field" name="estado" defaultValue={task.estado}>
              {Object.entries(states)
                .filter(([key]) => key !== "LEGACY_BLOCKED")
                .map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
            </select>
            <button className="btn" type="submit">
              Actualizar
            </button>
          </form>
        </section>
          )}
          <section id="task-checklist" className="card tableCard taskChecklistPanelV4">
        <div className="taskSectionHeadingV4"><UiIcon name="tasks" size={19}/><div><span className="detailLabel">Pasos de verificación</span><h2>Checklist</h2></div></div>
        {task.checklist.length ? (
          <ul className="simpleList">
            {task.checklist.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.contenido}</strong>
                  <br />
                  <span className="muted small">
                    Propietario: {item.propietario.nombre}
                  </span>
                </span>
                {(user.roles.includes("ADMIN") ||
                  item.propietario.id === user.id) && (
                  <form
                    action={toggleChecklistItem.bind(
                      null,
                      id,
                      item.id,
                      !item.completado,
                    )}
                  >
                    <button className="btn btnSecondary" type="submit">
                      {item.completado ? "Reabrir" : "Completar"}
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Sin elementos.</p>
        )}
        {(task.responsableMiembro?.usuario.id === user.id || collaborator) && (
          <form
            action={createChecklistItem.bind(null, id)}
            className="actions"
            style={{ marginTop: 14 }}
          >
            <input
              className="field"
              name="contenido"
              maxLength={500}
              required
              placeholder="Nuevo elemento propio"
            />
            <button className="btn" type="submit">
              Agregar
            </button>
          </form>
        )}
          </section>
          <section id="task-comments" className="card tableCard taskCommentsPanelV4">
        <div className="taskSectionHeadingV4"><UiIcon name="chat" size={19}/><h2>Comentarios</h2></div>
        {task.comentarios.length ? (
          <ul className="simpleList">
            {task.comentarios.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.autor.nombre}</strong>
                  <br />
                  <span className="muted">{item.contenido}</span>
                </span>
                <time className="muted small">
                  {new Date(item.createdAt).toLocaleString("es-MX")}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Sin comentarios.</p>
        )}
        {canComment && (
          <form
            action={createTaskComment.bind(null, id)}
            className="actions"
            style={{ marginTop: 14 }}
          >
            <textarea
              className="field"
              name="contenido"
              maxLength={5000}
              required
              rows={3}
              placeholder="Escribe un comentario"
            />
            <button className="btn" type="submit">
              Comentar
            </button>
          </form>
        )}
          </section>
          {canTaskChat && <div id="chat" className="taskChatPanelV4 taskChatPanelV6"><RealtimeChat socketUrl={socketUrl} room={{scope:"TASK",taskId:id}} initialMessages={chat.data} userId={user.id} title="Chat de tarea"/></div>}
        </div>
        <aside className="taskSecondaryColumnV7" aria-label="Relaciones y recursos de la tarea">
          <section className="card tableCard taskCollabPanelV4">
            <div className="sectionHeader">
              <div className="taskSectionHeadingV4"><UiIcon name="users" size={19}/><h2>Colaboradores</h2></div>
              <span className="muted small">{task.colaboradores.length}</span>
            </div>
            {task.colaboradores.length ? (
              <ul className="simpleList">
                {task.colaboradores.map((item) => (
                  <li key={item.usuario.id}>
                    <span>
                      <strong>{item.usuario.nombre}</strong>
                      <br />
                      <span className="muted small">{item.usuario.correo}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Sin colaboradores asignados.</p>
            )}
          </section>
          <section id="task-subtasks" className="card tableCard taskHierarchySection">
            <div className="taskRelationIntro"><span className="taskRelationIcon"><UiIcon name="tasks" size={20}/></span><div><span className="detailLabel">Desglose de trabajo</span><h2>Subtareas</h2><p>Una subtarea forma parte de esta tarea principal y no es lo mismo que una dependencia.</p></div></div>
            {task.subtareas.length ? (
              <ul className="simpleList">
                {task.subtareas.map((item) => (
                  <li key={item.id}>
                    <Link className="tableLink" href={`/tasks/${item.id}`}>
                      {item.titulo}
                    </Link>
                    <span className="pill">
                      {states[item.estado] ?? item.estado}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Sin subtareas registradas.</p>
            )}
            {(user.roles.includes("ADMIN")||task.proyecto.responsableId===user.id)&&<Link className="btn btnSecondary" href={`/tasks/new?projectId=${task.proyecto.id}&parentId=${id}`}>+ Crear subtarea</Link>}
          </section>
          <section id="task-dependencies" className="card tableCard taskDependencySection">
            <div className="taskRelationIntro"><span className="taskRelationIcon"><UiIcon name="clock" size={20}/></span><div><span className="detailLabel">Orden del trabajo</span><h2>Dependencias</h2><p>Estas tareas deben resolverse antes. No son subtareas de esta tarea.</p></div></div>
            {task.dependeDe.length?<ul className="simpleList">{task.dependeDe.map(item=><li key={item.dependeDe.id}><Link href={`/tasks/${item.dependeDe.id}`}>{item.dependeDe.titulo}</Link><span className={`statusBadge taskStatus taskStatus${item.dependeDe.estado}`}>{states[item.dependeDe.estado]??item.dependeDe.estado}</span></li>)}</ul>:<p className="muted">No tiene dependencias registradas.</p>}
            {(user.roles.includes("ADMIN")||task.proyecto.responsableId===user.id)&&<Link href={`/tasks/${id}/edit`} className="btn btnSecondary">Administrar dependencias</Link>}
          </section>
          <section id="task-evidence" className="card tableCard taskEvidencePanelV4">
            <div className="sectionHeader"><div><span className="detailLabel">Archivos privados</span><h2>Evidencias</h2></div><span className="muted small">{evidence.data.length}</span></div>
            {evidence.data.length ? <ul className="simpleList">{evidence.data.map(item=><li key={item.id}><span><strong>{item.archivo.nombreOriginal}</strong><br/><span className="muted small">{item.autor.nombre} · {Math.max(1,Math.ceil(Number(item.archivo.tamanoBytes)/1024))} KB{item.descripcion?` · ${item.descripcion}`:""}</span></span><a className="btn btnSecondary" href={`/api/task-evidence/${id}/${item.id}`}>Descargar</a></li>)}</ul>:<p className="muted">Sin evidencias adjuntas.</p>}
            {canTaskChat&&<form action={uploadTaskEvidence.bind(null,id)} className="evidenceForm"><label><span>Archivo (máximo 10 MB)</span><input className="field" type="file" name="file" required accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.txt"/></label><label><span>Descripción opcional</span><input className="field" name="descripcion" maxLength={1000}/></label><button className="btn" type="submit">Adjuntar evidencia</button></form>}
          </section>
        </aside>
      </div>
      </div>
    </AppShell>
  );
}
