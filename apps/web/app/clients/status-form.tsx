"use client";

import { useFormStatus } from "react-dom";

function StatusButton({ activate }: { activate: boolean }) {
  const { pending } = useFormStatus();
  const label = activate ? "Activar cliente" : "Desactivar cliente";
  return <button className="btn btnSecondary" type="submit" disabled={pending}>{pending ? "Actualizando…" : label}</button>;
}

export function StatusForm({ action, activate }: { action: () => void | Promise<void>; activate: boolean }) {
  return <form action={action}><StatusButton activate={activate} /></form>;
}
