import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { EqualHeightGrid } from "../components/equal-height-grid";
import { PageHeader } from "../components/page-header";
import { UiIcon } from "../components/ui-icon";
import { getRequests } from "../../lib/api";
import { requestStatusLabels, requestWorkflowStatuses } from "../../lib/status-labels";


export default async function RequestsPage({ searchParams }: { searchParams: Promise<{state?: string}> }) {
  const query = await searchParams;
  const state = requestWorkflowStatuses.includes(query.state as (typeof requestWorkflowStatuses)[number]) ? query.state : undefined;
  const { data } = await getRequests({ state });
  const pending = data.filter(item => item.estado === "PENDING").length;
  const processing = data.filter(item => item.estado === "IN_PROGRESS").length;
  const attended = data.filter(item => item.estado === "ATTENDED").length;

  return <AppShell><div className="requestsWorkspaceV6">
    <PageHeader eyebrow="Atención a clientes" title="Solicitudes externas" description="Consulta, asigna y da seguimiento a las peticiones de tus clientes dentro de tu alcance autorizado." />
    <EqualHeightGrid as="section" className="requestsOverviewV6" ariaLabel="Resumen de solicitudes del filtro actual">
      <article className="requestStatCard"><span>Total en esta vista</span><strong>{data.length}</strong><small>Solicitudes accesibles</small></article>
      <article className="requestStatCard"><span>Pendientes</span><strong>{pending}</strong><small>Por revisar</small></article>
      <article className="requestStatCard"><span>En proceso</span><strong>{processing}</strong><small>Con seguimiento</small></article>
      <article className="requestStatCard"><span>Atendidas</span><strong>{attended}</strong><small>Con respuesta</small></article>
    </EqualHeightGrid>
    <section className="directorySurface requestDirectoryV6">
      <header className="requestDirectoryHeaderV6"><div><span className="detailLabel">Bandeja de atención</span><h2>Solicitudes y seguimiento</h2><p>Abre una solicitud para consultar su conversación y actualizar su estado.</p></div>
        <form className="requestFilterV6"><label><span>Filtrar por estado</span><select name="state" defaultValue={state ?? ""}><option value="">Todos los estados</option>{requestWorkflowStatuses.map((value) => <option value={value} key={value}>{requestStatusLabels[value]}</option>)}</select></label><button className="btn btnSecondary" type="submit">Aplicar</button></form>
      </header>
      {data.length ? <div className="requestCardListV6">{data.map(item => <article className="requestCardV6" key={item.id}>
        <div className="requestCardIconV6"><UiIcon name="mail" size={20}/></div>
        <div className="requestCardMainV6"><div className="requestCardTopV6"><span className="detailLabel">{item.proyecto.cliente.nombre}</span><span className={`statusBadge requestStatus${item.estado}`}>{requestStatusLabels[item.estado] ?? item.estado}</span></div>
          <h3><Link href={`/requests/${item.id}`}>{item.titulo}</Link></h3><p>{item.proyecto.nombre}</p>
          <div className="requestCardFootV6"><span><UiIcon name="users" size={14}/>{item.asignadoA?.nombre ?? "Sin asignar"}</span><span><UiIcon name="chat" size={14}/>{item._count.comentarios} comentario(s)</span><span>Origen: {item.cuentaCliente?.contacto.nombre ?? item.registradoPor?.nombre ?? "No registrado"}</span></div>
        </div><Link className="btn btnSecondary requestCardActionV6" href={`/requests/${item.id}`}>Ver detalle <UiIcon name="arrow" size={15}/></Link>
      </article>)}</div> : <div className="workspaceEmpty"><h2>No hay solicitudes en este filtro</h2><p>Prueba otro estado. Aquí aparecerán las peticiones de cuentas cliente que puedas consultar.</p></div>}
    </section>
  </div></AppShell>;
}
