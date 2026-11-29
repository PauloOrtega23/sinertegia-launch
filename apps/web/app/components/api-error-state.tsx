"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BrandMark } from "./brand-mark";

/**
 * Fallback de error independiente de la sesion.
 * Una frontera de error de Next.js es un Client Component: no puede importar
 * AppShell, getMe ni ningun modulo que utilice next/headers.
 */
export function ApiErrorState({
  title,
  error,
  reset,
}: {
  title: string;
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(`Error al cargar ${title}:`, error);
  }, [title, error]);

  return (
    <main className="premiumLogin">
      <section className="loginStory" aria-label="Sinertegia Launch">
        <BrandMark inverse />
        <div className="loginOrbit loginOrbitOne" aria-hidden="true" />
        <div className="loginOrbit loginOrbitTwo" aria-hidden="true" />
        <div className="loginNodes" aria-hidden="true"><i /><i /><i /><i /></div>
        <div className="loginCopy">
          <span className="kicker">Centro de operaciones</span>
          <h1>Tu trabajo sigue aqui.</h1>
          <p>Ocurrio un problema al cargar esta seccion. Puedes intentar nuevamente sin perder los datos guardados.</p>
        </div>
        <p className="loginFooter">Sinertegia Launch · Gestion interna</p>
      </section>
      <section className="loginFormPanel">
        <div className="login card" role="alert">
          <div className="loginEyebrow">Error al cargar</div>
          <h2>{title} no esta disponible temporalmente</h2>
          <p className="muted">No fue posible obtener la informacion. Comprueba que la API este iniciada y vuelve a intentarlo.</p>
          {error.digest && <p className="muted small">Codigo de diagnostico: {error.digest}</p>}
          <div className="loginFields">
            <button className="btn" type="button" onClick={reset}>Reintentar</button>
            <Link className="btn btnSecondary" href="/dashboard">Ir al Dashboard</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
