import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { PageHeader } from "../components/page-header";
import { UiIcon } from "../components/ui-icon";
import { ApiError, getProductivity, type ProductivityReport } from "../../lib/api";

const labels={week:"Semana",month:"Mes",year:"Año"} as const;
const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(part=>part[0]?.toUpperCase()).join("")||"SL";

export default async function ProductivityPage({searchParams}:{searchParams:Promise<{period?:string}>}){
  const query=await searchParams;
  const period=query.period==="week"||query.period==="year"?query.period:"month";
  let report:ProductivityReport;
  try {report=await getProductivity(period);} catch (error) {
    if (error instanceof ApiError && error.status===403) return <AppShell><PageHeader eyebrow="Resultados del equipo" title="Productividad" description="Contribuciones registradas al completar tareas principales, sin inflar el total empresarial."/><section className="approvedDirectorySurface"><div className="approvedEmpty"><span><UiIcon name="chart" size={26}/></span><h2>Productividad no disponible para este perfil</h2><p>Este informe está reservado para administradores y responsables principales de proyecto.</p><Link className="btn btnSecondary" href="/projects">Consultar mis proyectos</Link></div></section></AppShell>;
    throw error;
  }
  const totalContributions=report.contributors.reduce((total,item)=>total+item.total,0);
  return <AppShell><div className="approvedProductivity">
    <PageHeader eyebrow="Resultados del equipo" title="Productividad" description="Contribuciones registradas al completar tareas principales, sin inflar el total empresarial."/>
    <nav className="periodTabs" aria-label="Periodo">{Object.entries(labels).map(([value,label])=><Link className={period===value?"active":""} href={`/productivity?period=${value}`} key={value}>{label}</Link>)}</nav>
    <section className="approvedMetricGrid approvedMetricGridTwo" aria-label="Resumen de productividad">
      <article className="approvedSummaryCard"><span className="approvedSummaryIcon"><UiIcon name="tasks"/></span><div><small>Tareas principales completadas</small><strong>{report.totalTasks}</strong><p>Desde {new Intl.DateTimeFormat("es-MX",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(report.start))}</p></div></article>
      <article className="approvedSummaryCard"><span className="approvedSummaryIcon"><UiIcon name="users"/></span><div><small>Personas con contribución</small><strong>{report.contributors.length}</strong><p>Responsables y colaboradores vigentes</p></div></article>
    </section>
    <section className="approvedDirectorySurface approvedProductivityTable"><div className="approvedSurfaceHeading"><div><span className="detailLabel">Atribución individual</span><h2>Contribuciones por persona</h2><p>Participación calculada sobre {totalContributions} contribuciones registradas en el periodo.</p></div></div>{report.contributors.length?<div className="premiumTableWrap"><table className="premiumTable"><thead><tr><th>Persona</th><th>Total</th><th>Como responsable</th><th>Como colaborador</th><th>% de contribuciones</th></tr></thead><tbody>{report.contributors.map(item=>{const share=totalContributions?Math.round(item.total/totalContributions*1000)/10:0;return <tr key={item.usuario.id}><td><span className="approvedPerson"><i>{initials(item.usuario.nombre)}</i><strong>{item.usuario.nombre}</strong></span></td><td className="approvedNumeric"><strong>{item.total}</strong></td><td className="approvedNumeric">{item.responsable}</td><td className="approvedNumeric">{item.colaborador}</td><td><span className="approvedContribution"><strong>{share.toLocaleString("es-MX",{maximumFractionDigits:1})}%</strong><i><span style={{width:`${share}%`}}/></i></span></td></tr>})}</tbody></table></div>:<div className="approvedEmpty"><span><UiIcon name="chart" size={26}/></span><h2>Sin tareas completadas en el periodo</h2><p>El informe aparecerá cuando una tarea principal se complete con participantes asignados.</p></div>}</section>
  </div></AppShell>;
}
