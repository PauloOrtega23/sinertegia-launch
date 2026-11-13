import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { DashboardPreviewCard } from "../components/dashboard-preview-card";
import { EqualHeightGrid } from "../components/equal-height-grid";
import { MetricCard } from "../components/metric-card";
import { PageHeader } from "../components/page-header";
import { UiIcon } from "../components/ui-icon";
import { getDashboard, getMe } from "../../lib/api";

export default async function Dashboard() {
  const [me, dashboard] = await Promise.all([getMe(), getDashboard()]);
  const completed = dashboard.summary.completedMainTasks;
  const totalMain = dashboard.summary.totalMainTasks;
  const completion = totalMain ? Math.round(completed / totalMain * 100) : 0;
  const isAdmin = me.roles.includes("ADMIN");
  const taskDistribution = [
    { label: "Por iniciar", count: dashboard.myTaskDistribution.pending, color: "#e9bd60" },
    { label: "En proceso", count: dashboard.myTaskDistribution.inProgress, color: "#61b4d3" },
    { label: "En espera o revisión", count: dashboard.myTaskDistribution.waiting, color: "#9e8ad9" },
    { label: "Finalizadas o canceladas", count: dashboard.myTaskDistribution.closed, color: "#66b693" },
  ];
  let chartPosition = 0;
  const chartTotal = taskDistribution.reduce((sum, item) => sum + item.count, 0);
  const slices = taskDistribution.map((item) => {
    const from = chartPosition;
    chartPosition += chartTotal ? item.count / chartTotal * 100 : 0;
    return `${item.color} ${from}% ${chartPosition}%`;
  });
  const donutBackground = chartTotal ? `conic-gradient(${slices.join(",")})` : "#31435a";

  return <AppShell>
    <PageHeader className="dashboardHeader" eyebrow="Mi espacio de trabajo" pretitle={<p className="greeting">Hola, {me.nombre}</p>} title="Tu centro de trabajo" description="Primero lo urgente. Después, el avance y las actividades de tus proyectos." action={<Link className="contextAction" href="/projects">Abrir proyectos <UiIcon name="arrow" size={16}/></Link>}/>

    <EqualHeightGrid as="section" className="dashboardMetrics" ariaLabel="Indicadores de mi trabajo">
      <MetricCard label="Mis tareas vencidas" value={dashboard.myWork.overdue} description="requieren atención" icon={<UiIcon name="clock"/>} tone="coral"/>
      <MetricCard label="Vencen hoy" value={dashboard.myWork.dueToday} description="de mis asignaciones" icon={<UiIcon name="tasks"/>}/>
      <MetricCard label="Próximos 7 días" value={dashboard.myWork.dueWeek} description="mis tareas próximas" icon={<UiIcon name="calendar"/>} tone="blue"/>
      <MetricCard label="Proyectos a mi cargo" value={dashboard.myWork.leadProjects} description="responsable principal" icon={<UiIcon name="projects"/>} tone="violet"/>
    </EqualHeightGrid>

    <section className="dashboardFocusGrid">
      <DashboardPreviewCard section="myTasks" eyebrow="Mi trabajo / Prioridad" title="Urgentes y pendientes" description="Tareas que tienes asignadas o en las que colaboras, ordenadas por vencimiento y prioridad." emptyText="No tienes tareas abiertas asignadas ni colaboraciones pendientes." initialItems={dashboard.myPriorityTasks} total={dashboard.feedTotals.myTasks} referenceNow={dashboard.generatedAt} className="focusTasksPanel" destination={{ href: "/tasks?scope=mine", label: "Ver mis tareas" }}/>
      <article className="dashboardResponsibilityPanel"><span className="eyebrow">Mis responsabilidades</span><h2>Proyectos y participación</h2><p>Accede directamente al trabajo que coordinas o al equipo donde colaboras.</p><Link className="dashboardResponsibilityCard" href="/projects?scope=lead"><span className="dashboardResponsibilityIcon"><UiIcon name="projects"/></span><span><strong>A mi cargo</strong><small>Responsable principal</small></span><b>{dashboard.myWork.leadProjects}</b><UiIcon name="arrow" size={16}/></Link><Link className="dashboardResponsibilityCard" href="/projects?scope=member"><span className="dashboardResponsibilityIcon"><UiIcon name="users"/></span><span><strong>Donde participo</strong><small>Integrante del equipo</small></span><b>{dashboard.myWork.memberProjects}</b><UiIcon name="arrow" size={16}/></Link><Link className="dashboardSecondaryLink" href="/tasks?scope=all">Consultar tareas de proyectos accesibles <UiIcon name="arrow" size={15}/></Link></article>
    </section>

    <section className="dashboardInsightGridV5" aria-label="Panorama de trabajo">
      <article className="darkPanel dashboardCompletionV5">
        <div className="panelHeading"><div><span className="eyebrow">Avance del trabajo autorizado</span><h2>Progreso de tareas principales</h2></div><strong className="dashboardCompletionValueV5">{completion}%</strong></div>
        {totalMain ? <>
          <div className="dashboardCompletionCountsV5"><div><strong>{completed}</strong><span>Completadas</span></div><div><strong>{totalMain - completed}</strong><span>Por completar</span></div><div><strong>{totalMain}</strong><span>No canceladas</span></div></div>
          <div className="dashboardCompletionTrackV5" role="meter" aria-label="Tareas principales completadas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completion}><span style={{ width: `${completion}%` }}/></div>
          <p className="dashboardCompletionNoteV5">Proporción de tareas principales finalizadas; no se calcula avance parcial de subtareas.</p>
        </> : <div className="compactEmpty">No hay tareas principales para este indicador.</div>}
      </article>
      <article className="darkPanel dashboardMixV5">
        <div className="panelHeading"><div><span className="eyebrow">Distribución personal</span><h2>Estados de mis tareas</h2></div><Link className="dashboardInsightLinkV5" href="/tasks?scope=mine">Ver tareas <UiIcon name="arrow" size={15}/></Link></div>
        <div className="dashboardMixBodyV5"><div className="dashboardDonut" style={{ background: donutBackground }} role="img" aria-label={`Distribución de mis ${chartTotal} tareas por estado`}><div className="dashboardDonutHole"><strong>{chartTotal}</strong><span>Mis tareas</span></div></div><ul className="dashboardMixLegendV5">{taskDistribution.map((item) => <li key={item.label}><span className="dashboardMixColorV5" style={{ background: item.color }}/><span>{item.label}</span><strong>{item.count}</strong></li>)}</ul></div>
      </article>
    </section>

    <section className="dashboardPulseStripV5" aria-label="Indicadores de operación autorizados">
      <Link href="/projects" className="dashboardPulseCardV5"><span>Proyectos con atención</span><strong>{dashboard.summary.attentionProjects}</strong><small>Consultar proyectos <UiIcon name="arrow" size={14}/></small></Link>
      <Link href="/requests" className="dashboardPulseCardV5"><span>Solicitudes pendientes</span><strong>{dashboard.summary.pendingRequests}</strong><small>Consultar solicitudes <UiIcon name="arrow" size={14}/></small></Link>
      <Link href="/meetings" className="dashboardPulseCardV5"><span>Reuniones próximas</span><strong>{dashboard.summary.upcomingMeetings}</strong><small>Ver reuniones <UiIcon name="arrow" size={14}/></small></Link>
      <Link href="/tasks" className="dashboardPulseCardV5"><span>Tareas por vencer del alcance</span><strong>{dashboard.summary.dueTasks}</strong><small>Ver tareas <UiIcon name="arrow" size={14}/></small></Link>
    </section>

    <section className="dashboardGrid dashboardOperationsGrid">
      <DashboardPreviewCard section="attentionProjects" eyebrow="Portafolio autorizado" title="Proyectos que requieren atención" emptyText="No hay proyectos pausados o con vencimientos atrasados." initialItems={dashboard.attentionProjects} total={dashboard.feedTotals.attentionProjects} referenceNow={dashboard.generatedAt} className="operationPanel operationPanelWide" destination={{ href: "/projects?scope=all", label: "Ver proyectos" }}/>
      {isAdmin && <DashboardPreviewCard
        section="priorityTasks"
        eyebrow="Supervisión administrativa"
        title="Tareas del equipo"
        emptyText="No hay tareas abiertas."
        initialItems={dashboard.priorityTasks}
        total={dashboard.feedTotals.priorityTasks}
        referenceNow={dashboard.generatedAt}
        className="operationPanel"
        destination={{ href: "/tasks?scope=all", label: "Todas las tareas" }}
      />}
    </section>

    <section className="dashboardGrid dashboardSupportGrid">
      <DashboardPreviewCard section="meetings" eyebrow="Agenda" title="Próximas actividades" emptyText="No hay reuniones futuras." initialItems={dashboard.meetings} total={dashboard.feedTotals.meetings} referenceNow={dashboard.generatedAt} destination={{ href: "/agenda", label: "Abrir agenda" }}/>
      <DashboardPreviewCard section="requests" eyebrow="Seguimiento" title="Solicitudes pendientes" emptyText="No hay solicitudes pendientes." initialItems={dashboard.requests} total={dashboard.feedTotals.requests} referenceNow={dashboard.generatedAt} destination={{ href: "/requests", label: "Ver solicitudes" }}/>
      <DashboardPreviewCard section="activity" eyebrow="Registro interno" title="Actividad reciente" emptyText="No hay actividad reciente." initialItems={dashboard.activity} total={dashboard.feedTotals.activity} referenceNow={dashboard.generatedAt}/>
    </section>
  </AppShell>;
}
