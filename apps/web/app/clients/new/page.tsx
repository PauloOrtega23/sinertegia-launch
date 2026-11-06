import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "../../components/app-shell";
import { getMe } from "../../../lib/api";
import { createClient } from "../actions";
import { ClientForm } from "../client-form";

export default async function NewClientPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [user, params] = await Promise.all([getMe(), searchParams]);
  if (!user.roles.includes("ADMIN")) redirect("/clients?error=No%20tienes%20permiso%20para%20registrar%20clientes.");
  return <AppShell><header className="pageHeader"><div><div className="kicker">Clientes</div><h1>Registrar cliente</h1><p className="muted">Crea un registro administrativo. No crea una cuenta de acceso.</p></div><Link className="btn btnSecondary" href="/clients">Cancelar</Link></header>{params.error && <p className="notice noticeError" role="alert">{params.error}</p>}<ClientForm action={createClient} submitLabel="Registrar cliente" /></AppShell>;
}
