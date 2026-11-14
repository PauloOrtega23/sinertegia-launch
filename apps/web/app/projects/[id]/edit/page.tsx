import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "../../../components/app-shell";
import { PageHeader } from "../../../components/page-header";
import { ApiError, getMe, getProject } from "../../../../lib/api";
import { updateProject } from "../../actions";
import { ProjectForm } from "../../project-form";

export default async function EditProjectPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{error?:string}>}) {
  const [{id},query,user] = await Promise.all([params,searchParams,getMe()]);
  if (!user.roles.includes("ADMIN")) redirect(`/projects/${id}?error=No%20tienes%20permiso%20para%20editar%20el%20proyecto.`);
  let project;
  try { project = await getProject(id); } catch (error) { if (error instanceof ApiError && [403, 404].includes(error.status)) redirect(`/projects?error=${encodeURIComponent("El proyecto solicitado no está disponible.")}`); throw error; }
  return <AppShell><PageHeader eyebrow="Proyectos" title="Editar proyecto" description="Actualiza datos generales, estado y fechas." action={<Link className="btn btnSecondary" href={`/projects/${id}`}>Cancelar</Link>} />{query.error && <p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}<ProjectForm action={updateProject.bind(null,id)} project={project}/></AppShell>;
}

