import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "../../components/app-shell";
import { ApiError, getClient, getMe } from "../../../lib/api";
import { changeClientStatus } from "../actions";
import { StatusForm } from "../status-form";

export default async function ClientDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string; error?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  let client;
  try { client = await getClient(id); } catch (error) { if (error instanceof ApiError && error.status === 404) notFound(); throw error; }
  const user = await getMe();
  const isAdmin = user.roles.includes("ADMIN");
  const statusAction = changeClientStatus.bind(null, client.id, !client.activo);
  return <AppShell><header className="pageHeader"><div><div className="kicker">Clientes</div><h1>{client.nombre}</h1><p className="muted">Registro administrativo de Sinertegia.</p></div><div className="actions"><Link className="btn btnSecondary" href="/clients">Volver al listado</Link>{isAdmin && <Link className="btn" href={`/clients/${client.id}/edit`}>Editar</Link>}</div></header>{query.message && <p className="notice" role="status">{query.message}</p>}{query.error && <p className="notice noticeError" role="alert">{query.error}</p>}<section className="card"><div className="detailGrid"><div><span className="detailLabel">Correo de contacto</span><p>{client.correoContacto ?? "No registrado"}</p></div><div><span className="detailLabel">Teléfono</span><p>{client.telefono ?? "No registrado"}</p></div><div><span className="detailLabel">Estado</span><p><span className="pill">{client.activo ? "ACTIVO" : "INACTIVO"}</span></p></div></div>{isAdmin && <div className="statusAction"><StatusForm action={statusAction} activate={!client.activo} /></div>}</section><section className="card tableCard"><h2>Proyectos no archivados</h2>{client.proyectos.length ? <ul className="simpleList">{client.proyectos.map(project => <li key={project.id}><span>{project.nombre}</span><span className="pill">{project.estado}</span></li>)}</ul> : <p className="muted">Este cliente no tiene proyectos no archivados asociados.</p>}</section></AppShell>;
}
