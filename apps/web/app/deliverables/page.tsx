import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { PageHeader } from "../components/page-header";
import { getDeliverables, getMe, getProjects } from "../../lib/api";

export default async function DeliverablesPage({searchParams}:{searchParams:Promise<{projectId?:string}>}) {
  const [query,user]=await Promise.all([searchParams,getMe()]);
  const scope=user.roles.includes("ADMIN")?"all" as const:"lead" as const;
  const [{data},eligibleProjects]=await Promise.all([
    getDeliverables(query.projectId),
    getProjects({archived:"false",scope}),
  ]);
  const canCreate=eligibleProjects.meta.total>0;
  return <AppShell>
    <PageHeader eyebrow="Versiones internas" title="Entregables" description="Archivos versionados por proyecto. Las decisiones de cliente no se habilitan hasta aprobar P-06/P-07." action={canCreate&&<Link className="btn" href={`/deliverables/new${query.projectId?`?projectId=${query.projectId}`:""}`}>Nuevo entregable</Link>}/>
    <section className="directorySurface">{data.length?<div className="premiumTableWrap"><table className="premiumTable"><thead><tr><th>Entregable</th><th>Proyecto</th><th>Tarea</th><th>Versiones</th><th>Creado por</th></tr></thead><tbody>{data.map(item=><tr key={item.id}><td><Link className="tableLink" href={`/deliverables/${item.id}`}>{item.nombre}</Link></td><td><strong>{item.proyecto.nombre}</strong><small className="tableSubline">{item.proyecto.cliente.nombre}</small></td><td>{item.tarea?.titulo??"Sin tarea vinculada"}</td><td>{item._count.versiones}</td><td>{item.creadoPor.nombre}</td></tr>)}</tbody></table></div>:<div className="workspaceEmpty"><h2>Sin entregables autorizados</h2><p>{canCreate?"Crea el primero dentro de un proyecto donde seas responsable.":"Los entregables aparecerán cuando tengas un proyecto a tu cargo."}</p></div>}</section>
  </AppShell>;
}
