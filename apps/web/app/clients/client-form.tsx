"use client";

import { useFormStatus } from "react-dom";
import type { Client } from "../../lib/api";

type Props = {
  client?: Client;
  action: (formData: FormData) => void | Promise<void>;
  submitLabel: string;
};

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <button className="btn" type="submit" disabled={pending}>{pending ? "Guardando…" : label}</button>;
}

export function ClientForm({ client, action, submitLabel }: Props) {
  return <form action={action} className="card formCard">
    <div className="formGrid">
      <label className="fieldGroup" htmlFor="nombre">Nombre de la empresa
        <input className="field" id="nombre" name="nombre" defaultValue={client?.nombre} required maxLength={160} autoComplete="organization" />
      </label>
      <label className="fieldGroup" htmlFor="correoContacto">Correo de contacto
        <input className="field" id="correoContacto" name="correoContacto" type="email" defaultValue={client?.correoContacto ?? ""} maxLength={160} autoComplete="email" />
      </label>
      <label className="fieldGroup" htmlFor="telefono">Teléfono
        <input className="field" id="telefono" name="telefono" defaultValue={client?.telefono ?? ""} maxLength={25} autoComplete="tel" />
      </label>
    </div>
    <div className="actions"><SubmitButton label={submitLabel} /></div>
  </form>;
}
