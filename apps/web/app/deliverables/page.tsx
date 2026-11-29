import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { PageHeader } from "../components/page-header";
import { getDeliverables, getMe, getProjects } from "../../lib/api";
import { DeliverablesDirectory } from "./deliverables-directory";

export default async function DeliverablesPage({searchParams}:{searchParams:Promise<{projectId?:string}>}) {
  const [query,user]=await Promise.all([searchParams,getMe()]);
  const scope=user.roles.includes("ADMIN")?"all" as const:"lead" as const;
  const [{data},eligibleProjects]=await Promise.all([getDeliverables(),getProjects({archived:"false",scope})]);
  const canCreate=eligibleProjects.meta.total>0;
  const createHref=`/deliverables/new${query.projectId?`?projectId=${encodeURIComponent(query.projectId)}`:""}`;
  return <AppShell>
    <PageHeader eyebrow="Versiones internas" title="Entregables" description="Archivos versionados por proyecto. Las decisiones de cliente solo se reflejan cuando existe una confirmación formal." action={canCreate&&<Link className="contextAction" href={createHref}>+ Nuevo entregable</Link>}/>
    <DeliverablesDirectory data={data} canCreate={canCreate} createHref={createHref} initialProjectId={query.projectId}/>
  </AppShell>;
}
