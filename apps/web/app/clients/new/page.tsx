import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "../../components/app-shell";
import { PageHeader } from "../../components/page-header";
import { getMe } from "../../../lib/api";
import { createClient } from "../actions";
import { ClientForm } from "../client-form";

export default async function NewClientPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [user, params] = await Promise.all([getMe(), searchParams]);
  if (!user.roles.includes("ADMIN")) redirect("/clients?error=No%20tienes%20permiso%20para%20registrar%20clientes.");
  return <AppShell><PageHeader eyebrow="Clientes" title="Registrar cliente" description="Crea un registro administrativo. No crea una cuenta de acceso." action={<Link className="btn btnSecondary" href="/clients">Cancelar</Link>} />{params.error && <p className="notice noticeError routeFlashFallbackV6" role="alert">{params.error}</p>}<ClientForm action={createClient} submitLabel="Registrar cliente" /></AppShell>;
}
