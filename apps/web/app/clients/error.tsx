"use client";

export default function ClientsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="card"><h1>No se pudieron cargar los clientes</h1><p className="muted">Verifica la conexión con la API e intenta nuevamente.</p><button className="btn" onClick={() => reset()}>Reintentar</button></div>;
}
