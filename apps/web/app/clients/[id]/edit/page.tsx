import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "../../../components/app-shell";
import { ApiError, getClient, getMe } from "../../../../lib/api";
import { updateClient } from "../../actions";
import { ClientForm } from "../../client-form";

export default async function EditClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const [{ id }, user, query] = await Promise.all([params, getMe(), searchParams]);
  if (!user.roles.includes("ADMIN")) redirect(`/clients/${id}?error=No%20tienes%20permiso%20para%20editar%20clientes.`);
  let client;
  try { client = await getClient(id); } catch (error) { if (error instanceof ApiError && error.status === 404) notFound(); throw error; }
  return <AppShell><header className="pageHeader"><div><div className="kicker">Clientes</div><h1>Editar cliente</h1><p className="muted">Actualiza los datos que admite la API actual.</p></div><Link className="btn btnSecondary" href={`/clients/${client.id}`}>Cancelar</Link></header>{query.error && <p className="notice noticeError" role="alert">{query.error}</p>}<ClientForm client={client} action={updateClient.bind(null, client.id)} submitLabel="Guardar cambios" /></AppShell>;
}
