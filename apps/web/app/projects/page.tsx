import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { EqualHeightGrid } from "../components/equal-height-grid";
import { PageHeader } from "../components/page-header";
import { UiIcon } from "../components/ui-icon";
import { getClients, getMe, getProjects, type Project } from "../../lib/api";

const states:Record<string,string>={DRAFT:"Borrador",PLANNED:"Pendiente",ACTIVE:"En progreso",ON_HOLD:"Pausado",COMPLETED:"Finalizado",CANCELLED:"Cancelado"};
type Scope="lead"|"member"|"all";
type SearchParams=Promise<{scope?:string;q?:string;state?:string;clientId?:string;archived?:string;page?:string;message?:string;error?:string}>;
const date=(value:string|null)=>value?new Intl.DateTimeFormat("es-MX",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(value)):"Sin fecha";

export default async function ProjectsPage({searchParams}:{searchParams:SearchParams}) {
  const params=await searchParams;
  const user=await getMe();
  const admin=user.roles.includes("ADMIN");
  const scope:Scope=params.scope==="member"?"member":params.scope==="lead"?"lead":admin?"all":"lead";
  const q=params.q?.trim()??"";
  const state=Object.hasOwn(states,params.state??"")?params.state:undefined;
  const clientId=params.clientId||undefined;
  const archived=params.archived==="true"?"true" as const:undefined;
  const page=Math.max(1,Number(params.page??"1")||1);
  const [{data,meta,scopeCounts}, clients]=await Promise.all([
    getProjects({scope,q,state,clientId,archived,page}),
    admin?getClients({active:"true",pageSize:100}):Promise.resolve({data:[]}),
  ]);
  const canCreate=admin||Boolean(user.puedeCrearProyectos);
  const url=(currentScope:Scope,nextPage=1)=>`/projects?${new URLSearchParams({scope:currentScope,...(q?{q}:{}),...(state?{state}:{}),...(clientId?{clientId}:{}),...(archived?{archived}:{}),page:String(nextPage)})}`;
  const scopes=[
    {value:"lead" as const,label:"A mi cargo",description:"Soy responsable principal",count:scopeCounts.lead},
    {value:"member" as const,label:"Donde participo",description:"Colaboro con otro responsable",count:scopeCounts.member},
    {value:"all" as const,label:admin?"Portafolio completo":"Todos mis proyectos",description:admin?"Acceso administrativo":"Proyectos a los que pertenezco",count:scope==="all"?meta.total:undefined},
  ];
  return <AppShell>
    <PageHeader eyebrow="Mi portafolio" title="Proyectos" description="Identifica los proyectos que coordinas y aquellos en los que colaboras." action={canCreate&&<Link className="contextAction" href="/projects/new"><span aria-hidden="true">+</span>Nuevo proyecto</Link>}/>
    {params.message&&<p className="notice routeFlashFallbackV6" role="status">{params.message}</p>}{params.error&&<p className="notice noticeError routeFlashFallbackV6" role="alert">{params.error}</p>}
    <EqualHeightGrid as="section" className="roleScopeGrid" ariaLabel="Proyectos por responsabilidad">{scopes.map(item=><Link key={item.value} href={url(item.value)} className={`roleScopeCard ${scope===item.value?"selected":""}`} aria-current={scope===item.value?"page":undefined}><div className="roleScopeCardTop"><span className="roleScopeIcon"><UiIcon name={item.value==="lead"?"projects":item.value==="member"?"users":"grid"}/></span><strong>{item.count??"Ver"}</strong></div><h2>{item.label}</h2><p>{item.description}</p></Link>)}</EqualHeightGrid>
    <section className="directorySurface portfolioSurface">
      <div className="portfolioSurfaceHeading"><div><span className="detailLabel">{scope==="lead"?"Responsabilidad principal":scope==="member"?"Participación activa":"Portafolio autorizado"}</span><h2>{scope==="lead"?"Proyectos a mi cargo":scope==="member"?"Proyectos donde participo":"Todos los proyectos"}</h2><p>Abre un proyecto para ver sus tareas, subtareas, Kanban y cronograma.</p></div><span className="portfolioResultCount">{meta.total} proyecto{meta.total===1?"":"s"}</span></div>
      <div className="directoryToolbar"><form className="directoryFilters" method="GET"><input type="hidden" name="scope" value={scope}/><label className="searchField"><UiIcon name="search"/><span className="srOnly">Buscar proyecto</span><input name="q" defaultValue={q} placeholder="Buscar por nombre..." maxLength={160}/></label><label className="statusSelect"><span>Estado</span><select name="state" defaultValue={state??""}><option value="">Todos</option>{Object.entries(states).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>{admin&&<label className="statusSelect"><span>Cliente</span><select name="clientId" defaultValue={clientId??""}><option value="">Todos</option>{clients.data.map(client=><option value={client.id} key={client.id}>{client.nombre}</option>)}</select></label>}<label className="statusSelect"><span>Archivo</span><select name="archived" defaultValue={archived??""}><option value="">Actuales</option><option value="true">Archivados</option></select></label><button className="filterButton" type="submit"><UiIcon name="filter"/>Filtrar</button>{(q||state||clientId||archived)&&<Link className="clearFilter" href={`/projects?scope=${scope}`}>Limpiar</Link>}</form></div>
      {data.length?<EqualHeightGrid className="portfolioCards">{data.map((project:Project)=><article className="portfolioProjectCard" key={project.id}><div className="portfolioProjectMain"><div className="portfolioProjectIcon"><UiIcon name="projects" size={22}/></div><div><span className="portfolioEyebrow">{project.cliente.nombre}</span><h3><Link href={`/projects/${project.id}?tab=tasks`}>{project.nombre}</Link></h3><p>{project.descripcion||"Sin descripción registrada."}</p></div></div><div className="portfolioProjectFacts"><span><UiIcon name="users" size={15}/>{project.responsable?.nombre??"Sin responsable"}</span><span><UiIcon name="calendar" size={15}/>{date(project.fechaInicio)} · {date(project.fechaFinEstimada)}</span><span><UiIcon name="tasks" size={15}/>{project.totalTareas} tarea{project.totalTareas===1?"":"s"}</span></div><footer><span className={`statusBadge projectStatus projectStatus${project.estado}`}>{states[project.estado]??project.estado}</span><Link className="portfolioOpen" href={`/projects/${project.id}?tab=tasks`}>Abrir proyecto <UiIcon name="arrow" size={15}/></Link></footer></article>)}</EqualHeightGrid>:<div className="empty premiumEmpty"><UiIcon name="projects" size={32}/><h2>{scope==="lead"?"Todavía no tienes proyectos a tu cargo":scope==="member"?"Todavía no participas en otros proyectos":"No hay proyectos disponibles"}</h2><p>{q||state||clientId||archived?"Prueba con otros filtros.":scope==="lead"?"Explora Donde participo para consultar tu trabajo con el equipo.":"Los proyectos autorizados aparecerán aquí."}</p>{scope==="lead"&&scopeCounts.member>0&&<Link href={url("member")} className="btn btnSecondary">Ver donde participo</Link>}</div>}
      {data.length>0&&<footer className="premiumPagination"><span>Mostrando {((meta.page-1)*meta.pageSize)+1}–{Math.min(meta.page*meta.pageSize,meta.total)} de {meta.total}</span><div>{meta.page>1&&<Link href={url(scope,meta.page-1)} aria-label="Anterior">‹</Link>}<span className="current">{meta.page}</span>{meta.page<meta.totalPages&&<Link href={url(scope,meta.page+1)} aria-label="Siguiente">›</Link>}</div></footer>}
    </section>
  </AppShell>;
}
