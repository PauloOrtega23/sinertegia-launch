import Link from "next/link";
import { AppShell } from "../../components/app-shell";
import { PageHeader } from "../../components/page-header";
import { getAllTasks, getMe, getProjects } from "../../../lib/api";
import { createDeliverable } from "../actions";

export default async function NewDeliverablePage({searchParams}:{searchParams:Promise<{projectId?:string;error?:string}>}) {
  const [query,user]=await Promise.all([searchParams,getMe()]);
  const scope=user.roles.includes("ADMIN")?"all" as const:"lead" as const;
  const firstPage=await getProjects({archived:"false",scope});
  const projects=[...firstPage.data];
  for(let page=2;page<=firstPage.meta.totalPages;page++) {
    const next=await getProjects({archived:"false",scope,page});
    projects.push(...next.data);
  }
  const selectedProjectId=projects.some(project=>project.id===query.projectId)?query.projectId:undefined;
  const tasks=selectedProjectId
    ?await getAllTasks({projectId:selectedProjectId,pageSize:100})
    :{data:[],meta:{page:1,pageSize:100,total:0,totalPages:1}};
  if(!projects.length) return <AppShell>
    <PageHeader eyebrow="Registro interno" title="Nuevo entregable" description="Crea el contenedor; después podrás publicar versiones inmutables."/>
    <section className="directorySurface"><div className="workspaceEmpty"><h2>No hay proyectos disponibles para publicar</h2><p>Solo ADMIN o el responsable principal puede crear entregables.</p><Link className="btn btnSecondary" href="/deliverables">Volver a entregables</Link></div></section>
  </AppShell>;
  return <AppShell>
    <PageHeader eyebrow="Registro interno" title="Nuevo entregable" description="Crea el contenedor; después podrás publicar versiones inmutables."/>
    {query.error&&<p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}
    <section className="directorySurface"><form action={createDeliverable} className="deliverableForm"><label>Proyecto<select name="projectId" required defaultValue={selectedProjectId??""}><option value="" disabled>Selecciona un proyecto</option>{projects.map(item=><option value={item.id} key={item.id}>{item.nombre}</option>)}</select></label><label>Tarea opcional<select name="tareaId" defaultValue=""><option value="">Sin tarea vinculada</option>{tasks.data.map(item=><option value={item.id} key={item.id}>{item.titulo}</option>)}</select></label><label>Nombre<input name="nombre" required maxLength={160}/></label><label className="wide">Descripción<textarea name="descripcion" maxLength={5000} rows={5}/></label><button className="btn" type="submit">Crear entregable</button></form></section>
  </AppShell>;
}
