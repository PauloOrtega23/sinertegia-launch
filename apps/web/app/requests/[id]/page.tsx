import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "../../components/app-shell";
import { UiIcon } from "../../components/ui-icon";
import { ApiError, getMe, getRequest, getUserOptions } from "../../../lib/api";
import { commentRequest, updateRequest } from "../actions";

const labels: Record<string, string> = { PENDING: "Pendiente", IN_PROGRESS: "En proceso", ATTENDED: "Atendida", CANCELLED: "Cancelada" };
export default async function RequestDetailPage({ params, searchParams }: { params: Promise<{id: string}>; searchParams: Promise<{message?: string;error?: string}> }) {
  const [{id}, query, me] = await Promise.all([params, searchParams, getMe()]);
  let item;
  try { item = await getRequest(id); }
  catch (error) { if (error instanceof ApiError && error.status === 404) notFound(); throw error; }
  const options = me.roles.includes("ADMIN") ? await getUserOptions() : {data: []};
  const canUpdate = me.roles.includes("ADMIN") || item.asignadoA?.id === me.id || item.proyecto.responsableId === me.id;
  const cliente = item.cuentaCliente?.contacto.nombre ?? item.registradoPor?.nombre ?? "No registrado";

  return <AppShell><div className="requestDetailV6">
    <header className="requestDetailHeroV6">
      <div><div className="kicker">{item.proyecto.cliente.nombre} / {item.proyecto.nombre}</div><h1>{item.titulo}</h1><p>{item.descripcion}</p><span className={`statusBadge requestStatus${item.estado}`}>{labels[item.estado] ?? item.estado}</span></div>
      <Link className="btn btnSecondary" href="/requests"><UiIcon name="arrow" size={16}/> Volver a solicitudes</Link>
    </header>
    {query.message && <p className="notice routeFlashFallbackV6" role="status">{query.message}</p>}
    {query.error && <p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}
    <section className="requestContextV6" aria-label="Datos de la solicitud">
      <article><span className="detailLabel">Estado actual</span><strong><span className={`statusBadge requestStatus${item.estado}`}>{labels[item.estado] ?? item.estado}</span></strong></article>
      <article><span className="detailLabel">Contacto solicitante</span><strong>{cliente}</strong><small>{item.cuentaCliente?.contacto.correo ?? ""}</small></article>
      <article><span className="detailLabel">Responsable interno</span><strong>{item.asignadoA?.nombre ?? "Sin asignar"}</strong><small>Seguimiento interno</small></article>
    </section>
    <div className="requestDetailColumnsV6">
      <section className="card requestConversationV6"><header><div><span className="detailLabel">Historial de atención</span><h2>Conversación</h2></div><span className="requestMessageCountV6">{item.comentarios.length} mensajes</span></header>
        {item.comentarios.length ? <ol className="requestMessageListV6">{item.comentarios.map(comment => {
          const author = comment.autorUsuario?.nombre ?? comment.autorCuenta?.contacto.nombre ?? "Autor";
          const internal = Boolean(comment.autorUsuario);
          return <li className={internal ? "requestMessageV6 internal" : "requestMessageV6 external"} key={comment.id}><span className="requestMessageAvatarV6" aria-hidden="true">{author.charAt(0).toUpperCase()}</span><div className="requestMessageBodyV6"><div className="requestMessageInfoV6"><strong>{author}</strong><span>{internal ? "Equipo interno" : "Cliente"}</span><time>{new Intl.DateTimeFormat("es-MX", {dateStyle:"short", timeStyle:"short"}).format(new Date(comment.createdAt))}</time></div><p>{comment.contenido}</p></div></li>;
        })}</ol> : <div className="requestEmptyConversationV6"><UiIcon name="chat" size={25}/><h3>Sin comentarios todavía</h3><p>La conversación aparecerá aquí cuando se registre una respuesta.</p></div>}
        <form action={commentRequest.bind(null,id)} className="requestReplyV6"><label htmlFor="requestReplyV6">Agregar una respuesta</label><textarea id="requestReplyV6" name="contenido" required maxLength={5000} rows={3} placeholder="Escribe un comentario de seguimiento para esta solicitud..."/><div><span>La respuesta será visible en la solicitud.</span><button className="btn" type="submit">Publicar comentario</button></div></form>
      </section>
      <aside className="requestAsideV6"><div className="card requestAsideCardV6"><span className="detailLabel">Contexto</span><h2>Proyecto vinculado</h2><Link href={`/projects/${item.proyecto.id}`} className="requestProjectLinkV6"><UiIcon name="projects" size={17}/>{item.proyecto.nombre}</Link><p>Cliente: {item.proyecto.cliente.nombre}</p></div>
        {canUpdate && <section className="card requestAsideCardV6"><span className="detailLabel">Administración</span><h2>Seguimiento interno</h2><form action={updateRequest.bind(null,id)} className="requestUpdateV6"><label>Estado<select name="estado" defaultValue={item.estado}>{Object.entries(labels).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>{me.roles.includes("ADMIN")&&<label>Asignar a<select name="asignadoAId" defaultValue={item.asignadoA?.id??""}><option value="">Sin asignar</option>{options.data.map(user=><option value={user.id} key={user.id}>{user.nombre}</option>)}</select></label>}<button className="btn" type="submit">Guardar seguimiento</button></form></section>}
      </aside>
    </div>
  </div></AppShell>;
}
