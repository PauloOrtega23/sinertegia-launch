import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { getClients, getMe } from "../../lib/api";

type SearchParams = Promise<{ q?: string; active?: string; message?: string; error?: string }>;

export default async function ClientsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const active = params.active === "true" || params.active === "false" ? params.active : undefined;
  const q = params.q?.trim() ?? "";
  const [{ data }, user] = await Promise.all([getClients({ q, active }), getMe()]);
  const isAdmin = user.roles.includes("ADMIN");

  return <AppShell>
    <header className="pageHeader">
      <div><div className="kicker">Administración</div><h1>Clientes</h1><p className="muted">Registros administrativos de empresas. Sus contactos autorizados accederán exclusivamente a Android mediante invitación.</p></div>
      {isAdmin && <Link className="btn" href="/clients/new">Registrar cliente</Link>}
    </header>
    {params.message && <p className="notice" role="status">{params.message}</p>}
    {params.error && <p className="notice noticeError" role="alert">{params.error}</p>}
    <section className="card">
      <form className="toolbar" method="GET">
        <label className="fieldGroup" htmlFor="q">Buscar por nombre
          <input className="field" id="q" name="q" defaultValue={q} maxLength={160} placeholder="Nombre de la empresa" />
        </label>
        <label className="fieldGroup" htmlFor="active">Estado
          <select className="field" id="active" name="active" defaultValue={active ?? ""}><option value="">Todos</option><option value="true">Activos</option><option value="false">Inactivos</option></select>
        </label>
        <div className="toolbarActions"><button className="btn" type="submit">Filtrar</button>{(q || active) && <Link className="btn btnSecondary" href="/clients">Limpiar</Link>}</div>
      </form>
    </section>
    <section className="card tableCard">
      <div className="sectionHeader"><h2>Clientes registrados</h2><span className="muted small">{data.length} resultado{data.length === 1 ? "" : "s"}</span></div>
      {data.length ? <div className="tableWrap"><table className="table"><thead><tr><th>Nombre</th><th>Correo</th><th>Teléfono</th><th>Estado</th><th><span className="srOnly">Acciones</span></th></tr></thead><tbody>{data.map(client => <tr key={client.id}><td>{client.nombre}</td><td>{client.correoContacto ?? "—"}</td><td>{client.telefono ?? "—"}</td><td><span className="pill">{client.activo ? "ACTIVO" : "INACTIVO"}</span></td><td><Link className="tableLink" href={`/clients/${client.id}`}>Ver detalle</Link></td></tr>)}</tbody></table></div> : <div className="empty"><h2>No hay clientes para mostrar</h2><p className="muted">{q || active ? "Modifica los filtros para ampliar la búsqueda." : "Registra el primer cliente administrativo para comenzar."}</p>{isAdmin && !q && !active && <Link className="btn" href="/clients/new">Registrar cliente</Link>}</div>}
    </section>
  </AppShell>;
}
