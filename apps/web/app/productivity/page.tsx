import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { PageHeader } from "../components/page-header";
import { ApiError, getProductivity, type ProductivityReport } from "../../lib/api";

const labels={week:"Semana",month:"Mes",year:"Año"} as const;
export default async function ProductivityPage({searchParams}:{searchParams:Promise<{period?:string}>}){
  const query=await searchParams;const period=query.period==="week"||query.period==="year"?query.period:"month";
  let report:ProductivityReport;
  try {
    report=await getProductivity(period);
  } catch (error) {
    if (error instanceof ApiError && error.status===403) {
      return <AppShell><PageHeader eyebrow="Resultados del equipo" title="Productividad" description="Contribuciones registradas al completar tareas principales, sin inflar el total empresarial."/><section className="directorySurface"><div className="workspaceEmpty"><h2>Productividad no disponible para este perfil</h2><p>Este informe está reservado para administradores y responsables principales de proyecto.</p><Link className="btn btnSecondary" href="/projects">Consultar mis proyectos</Link></div></section></AppShell>;
    }
    throw error;
  }
  return <AppShell><PageHeader eyebrow="Resultados del equipo" title="Productividad" description="Contribuciones registradas al completar tareas principales, sin inflar el total empresarial."/><nav className="periodTabs" aria-label="Periodo">{Object.entries(labels).map(([value,label])=><Link className={period===value?"active":""} href={`/productivity?period=${value}`} key={value}>{label}</Link>)}</nav><section className="productivitySummary"><article><span>Tareas principales completadas</span><strong>{report.totalTasks}</strong><small>Desde {new Intl.DateTimeFormat("es-MX",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(report.start))}</small></article><article><span>Personas con contribución</span><strong>{report.contributors.length}</strong><small>Responsables y colaboradores vigentes al completar</small></article></section><section className="directorySurface productivityTable"><div className="sectionHeader"><div><span className="detailLabel">Atribución individual</span><h2>Contribuciones por persona</h2></div></div>{report.contributors.length?<div className="premiumTableWrap"><table className="premiumTable"><thead><tr><th>Persona</th><th>Total</th><th>Como responsable</th><th>Como colaborador</th></tr></thead><tbody>{report.contributors.map(item=><tr key={item.usuario.id}><td><strong>{item.usuario.nombre}</strong></td><td>{item.total}</td><td>{item.responsable}</td><td>{item.colaborador}</td></tr>)}</tbody></table></div>:<div className="empty premiumEmpty"><h2>Sin tareas completadas en el periodo</h2><p>El informe aparecerá cuando una tarea principal se complete con participantes asignados.</p></div>}</section></AppShell>;
}
