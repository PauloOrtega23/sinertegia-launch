import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { EqualHeightGrid } from "../components/equal-height-grid";
import { MetricCard } from "../components/metric-card";
import { PageHeader } from "../components/page-header";
import { UiIcon } from "../components/ui-icon";
import { getClients, getMe } from "../../lib/api";

type SearchParams = Promise<{ q?: string; active?: string; page?: string; view?: string; message?: string; error?: string }>;

function clientInitials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(); }

export default async function ClientsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const active = params.active === "true" || params.active === "false" ? params.active : undefined;
  const q = params.q?.trim() ?? "";
  const page = Math.max(1, Number(params.page ?? "1") || 1);
  const view = params.view === "cards" ? "cards" : "table";
  const [{ data, meta }, user] = await Promise.all([getClients({ q, active, page }), getMe()]);
  const isAdmin = user.roles.includes("ADMIN");
  const pageUrl = (nextPage: number) => `/clients?${new URLSearchParams({ ...(q ? { q } : {}), ...(active ? { active } : {}), view, page: String(nextPage) })}`;
  const viewUrl = (nextView: "table" | "cards") => `/clients?${new URLSearchParams({ ...(q ? { q } : {}), ...(active ? { active } : {}), view: nextView, page: String(page) })}`;
  const activeShown = data.filter((client) => client.activo).length;
  const linkedProjects = data.reduce((total, client) => total + (client._count?.proyectos ?? 0), 0);
  const clientsWithProjects = data.filter((client) => (client._count?.proyectos ?? 0) > 0).length;

  return <AppShell>
    <PageHeader className="clientsHeader" eyebrow="Directorio" title="Clientes" description="Gestiona las empresas, sus contactos y relaciones de trabajo." action={isAdmin && <Link className="contextAction" href="/clients/new"><span aria-hidden="true">+</span> Nuevo cliente</Link>} />
    {params.message && <p className="notice routeFlashFallbackV6" role="status">{params.message}</p>}{params.error && <p className="notice noticeError routeFlashFallbackV6" role="alert">{params.error}</p>}
    <EqualHeightGrid as="section" className="clientMetrics" ariaLabel="Resumen de clientes">
      <MetricCard label="Clientes en esta vista" value={meta.total} description={active ? `filtro: ${active === "true" ? "activos" : "inactivos"}` : "empresas registradas"} icon={<UiIcon name="clients" />} />
      <MetricCard label="Activos en página" value={activeShown} description="según los resultados actuales" icon={<UiIcon name="check" />} tone="blue" />
      <MetricCard label="Proyectos asociados" value={linkedProjects} description="en los resultados de esta página" icon={<UiIcon name="projects" />} tone="violet" />
      <MetricCard label="Con proyectos" value={clientsWithProjects} description="empresas de esta página" icon={<UiIcon name="chart" />} tone="coral" />
    </EqualHeightGrid>
    <section className="directorySurface">
      <div className="directoryToolbar"><form className="directoryFilters" method="GET"><input type="hidden" name="view" value={view} /><label className="searchField" htmlFor="q"><UiIcon name="search" /><span className="srOnly">Buscar empresa</span><input id="q" name="q" defaultValue={q} maxLength={160} placeholder="Buscar clientes..." /></label><label className="statusSelect"><span>Estado</span><select id="active" name="active" defaultValue={active ?? ""}><option value="">Todos</option><option value="true">Activos</option><option value="false">Inactivos</option></select></label><button className="filterButton" type="submit"><UiIcon name="filter" /> Filtrar</button>{(q || active) && <Link className="clearFilter" href={`/clients?view=${view}`}>Limpiar</Link>}</form><div className="viewToggle" aria-label="Vista de directorio"><Link className={view === "table" ? "selected" : ""} href={viewUrl("table")} aria-label="Vista de tabla"><UiIcon name="list" /></Link><Link className={view === "cards" ? "selected" : ""} href={viewUrl("cards")} aria-label="Vista de tarjetas"><UiIcon name="grid" /></Link></div></div>
      {data.length ? view === "table" ? <div className="premiumTableWrap"><table className="premiumTable"><thead><tr><th>Empresa</th><th>Contacto administrativo</th><th>Proyectos</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{data.map((client) => <tr key={client.id}><td><Link className="companyCell" href={`/clients/${client.id}`}><span className="companyAvatar">{clientInitials(client.nombre)}</span><strong>{client.nombre}</strong></Link></td><td><span className="contactCell">{client.correoContacto ?? "Sin correo administrativo"}</span></td><td><strong>{client._count?.proyectos ?? 0}</strong></td><td><span className={`statusBadge ${client.activo ? "statusActive" : "statusInactive"}`}>{client.activo ? "Activo" : "Inactivo"}</span></td><td><Link className="rowAction" href={`/clients/${client.id}`} aria-label={`Ver ${client.nombre}`}><UiIcon name="more" /></Link></td></tr>)}</tbody></table></div> : <EqualHeightGrid className="clientCardGrid">{data.map((client) => <Link href={`/clients/${client.id}`} className="clientDirectoryCard" key={client.id}><div className="clientCardTop"><span className="companyAvatar">{clientInitials(client.nombre)}</span><span className={`statusBadge ${client.activo ? "statusActive" : "statusInactive"}`}>{client.activo ? "Activo" : "Inactivo"}</span></div><h2>{client.nombre}</h2><p>{client.correoContacto ?? "Sin correo administrativo"}</p><div><span>{client._count?.contactos ?? 0} contactos</span><span>{client._count?.proyectos ?? 0} proyectos</span></div></Link>)}</EqualHeightGrid> : <div className="empty premiumEmpty"><UiIcon name="clients" size={30} /><h2>No hay clientes para mostrar</h2><p>{q || active ? "Modifica los filtros para ampliar la búsqueda." : "Registra el primer cliente administrativo para comenzar."}</p>{isAdmin && !q && !active && <Link className="contextAction" href="/clients/new">Registrar cliente</Link>}</div>}
      {data.length > 0 && <footer className="premiumPagination"><span>Mostrando {((meta.page - 1) * meta.pageSize) + 1}–{Math.min(meta.page * meta.pageSize, meta.total)} de {meta.total} clientes</span><div>{meta.page > 1 && <Link href={pageUrl(meta.page - 1)} aria-label="Página anterior">‹</Link>}{Array.from({ length: meta.totalPages }, (_, index) => index + 1).filter((value) => value === 1 || value === meta.totalPages || Math.abs(value - meta.page) <= 1).map((value, index, values) => <span key={value}>{index > 0 && value - values[index - 1] > 1 && <i>…</i>}<Link className={value === meta.page ? "current" : ""} href={pageUrl(value)}>{value}</Link></span>)}{meta.page < meta.totalPages && <Link href={pageUrl(meta.page + 1)} aria-label="Página siguiente">›</Link>}</div></footer>}
    </section>
  </AppShell>;
}
