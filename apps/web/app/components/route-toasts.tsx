"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Toast = { id: number; kind: "success" | "error"; text: string };

/** Mensajes de las redirecciones Server Actions: no se muestran dentro del flujo del documento. */
export function RouteToasts() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastSeen = useRef<string>("");
  const [toast, setToast] = useState<Toast | null>(null);
  const currentQuery = searchParams.toString();

  useEffect(() => {
    const message = searchParams.get("error") ?? searchParams.get("message");
    const kind: Toast["kind"] = searchParams.has("error") ? "error" : "success";
    const key = `${pathname}?${currentQuery}`;
    if (!message) { lastSeen.current = ""; return; }
    if (key === lastSeen.current) return;
    lastSeen.current = key;
    setToast({ id: Date.now(), kind, text: message.slice(0, 420) });
  }, [pathname, currentQuery, searchParams]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(current => current?.id === toast.id ? null : current), toast.kind === "error" ? 8000 : 5200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  if (!toast) return null;
  return <div className="toastViewportV6" aria-label="Avisos de la aplicación">
    <div className={`toastV6 toastV6${toast.kind === "error" ? "Error" : "Success"}`} role={toast.kind === "error" ? "alert" : "status"}>
      <span className="toastMarkV6" aria-hidden="true">{toast.kind === "error" ? "!" : "✓"}</span>
      <div><strong>{toast.kind === "error" ? "No se pudo completar" : "Operación realizada"}</strong><p>{toast.text}</p></div>
      <button type="button" onClick={() => setToast(null)} aria-label="Cerrar notificación">×</button>
    </div>
  </div>;
}
