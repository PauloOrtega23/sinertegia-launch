import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "../../components/app-shell";
import { PageHeader } from "../../components/page-header";
import { getClients, getMe, getUserOptions } from "../../../lib/api";
import { createProject } from "../actions";
import { ProjectForm } from "../project-form";

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{error?:string}> }) {
  const [user, clients, users, query] = await Promise.all([getMe(), getClients({active:"true", pageSize:100}), getUserOptions(), searchParams]);
  if (!user.roles.includes("ADMIN") && !user.puedeCrearProyectos) redirect("/projects?error=No%20tienes%20autorizaci%C3%B3n%20para%20crear%20proyectos.");
  return <AppShell><PageHeader eyebrow="Proyectos" title="Nuevo proyecto" description="El proyecto quedará asociado a un cliente y a un responsable principal único." action={<Link className="btn btnSecondary" href="/projects">Cancelar</Link>} />{query.error && <p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}{clients.data.length && users.data.length ? <ProjectForm action={createProject} clients={clients.data} users={users.data} /> : <section className="card empty"><h2>No se puede crear el proyecto todavía</h2><p className="muted">Se necesita al menos un cliente activo y un usuario interno activo.</p></section>}</AppShell>;
}

