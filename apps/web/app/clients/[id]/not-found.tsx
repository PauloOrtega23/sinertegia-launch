import Link from "next/link";

export default function ClientNotFound() {
  return <div className="card"><h1>Cliente no encontrado</h1><p className="muted">El registro solicitado no existe o ya no está disponible.</p><Link className="btn" href="/clients">Volver a clientes</Link></div>;
}
