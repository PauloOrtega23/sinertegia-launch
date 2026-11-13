import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "../../components/app-shell";
import { ApiError, getDeliverable, getMe } from "../../../lib/api";
import { uploadDeliverableVersion, publishDeliverableForClient, confirmDeliverableApproval } from "../actions";

const feedbackLabels: Record<string,string> = { APPROVE: "Aprobó esta versión", CHANGES_REQUESTED: "Solicitó correcciones" };
export default async function DeliverablePage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{message?:string;error?:string}>}) {
  const [{id}, query, me] = await Promise.all([params,searchParams,getMe()]);
  let item;
  try { item = await getDeliverable(id); }
  catch(error) { if(error instanceof ApiError && error.status===404) notFound(); throw error; }
  const canPublish = me.roles.includes("ADMIN") || item.proyecto.responsableId === me.id;
  return <AppShell>
    <header className="pageHeader"><div><div className="kicker">{item.proyecto.cliente.nombre} · {item.proyecto.nombre}</div><h1>{item.nombre}</h1><p className="muted">{item.descripcion??"Sin descripción."}</p></div><Link className="btn btnSecondary" href="/deliverables">Volver</Link></header>
    {query.message && <p className="notice routeFlashFallbackV6" role="status">{query.message}</p>}
    {query.error && <p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}
    {canPublish && <section className="directorySurface"><h2>Agregar nueva versión</h2><form action={uploadDeliverableVersion.bind(null,id)} className="versionForm"><input type="file" name="file" required accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.txt"/><button className="btn" type="submit">Guardar versión privada</button></form><p className="muted small">Por seguridad, las versiones nuevas no son visibles para las cuentas cliente hasta que se publiquen expresamente.</p></section>}
    <section className="directorySurface deliverableVersions"><h2>Versiones y revisión del cliente</h2>
      {item.versiones.length ? <div className="versionList">{item.versiones.map(version => {
        const latest = version.respuestas[0];
        const canConfirm = canPublish && version.visibleCliente && version.estadoRevision!=="APPROVED" && latest?.decision==="APPROVE";
        return <article className="deliverableVersion" key={version.id}>
          <div className="deliverableVersionHeader"><div><strong>Versión {version.numeroVersion} · {version.archivo.nombreOriginal}</strong><p className="muted small">{version.enviadoPor.nombre} · {new Date(version.submittedAt).toLocaleString("es-MX")} · {Math.max(1,Math.ceil(Number(version.archivo.tamanoBytes)/1024))} KB</p></div><div className="deliverableVersionStatuses"><span className={`meetingState meetingState${version.visibleCliente?"CONFIRMED":"PROPOSED"}`}>{version.visibleCliente?"Visible para cliente":"Privada"}</span>{version.estadoRevision==="APPROVED"&&<span className="meetingState meetingStateCONFIRMED">Aprobación oficial confirmada</span>}</div></div>
          <div className="deliverableVersionActions"><a className="btn btnSecondary" href={`/api/deliverables/${id}/${version.id}`}>Descargar</a>
            {canPublish && !version.visibleCliente && <form action={publishDeliverableForClient.bind(null,id,version.id)}><button className="btn" type="submit">Publicar para cliente</button></form>}
            {canConfirm && <form action={confirmDeliverableApproval.bind(null,id,version.id)}><button className="btn" type="submit">Confirmar aprobación oficial</button></form>}
          </div>
          {version.visibleCliente && <div className="deliverableResponses"><h3>Respuestas recibidas</h3>{version.respuestas.length ? <ul>{version.respuestas.map(response => <li key={response.id}><strong>{response.cuentaCliente.contacto.nombre}</strong>: {feedbackLabels[response.decision]??response.decision} · <time>{new Date(response.createdAt).toLocaleString("es-MX")}</time>{response.comentario&&<p>{response.comentario}</p>}</li>)}</ul> : <p className="muted">Todavía no se han recibido respuestas del cliente.</p>}</div>}
        </article>;
      })}</div> : <p className="muted">Aún no hay versiones.</p>}
    </section>
  </AppShell>;
}
