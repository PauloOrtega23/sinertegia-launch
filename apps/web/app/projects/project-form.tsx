"use client";

import { useFormStatus } from "react-dom";
import type { Client, ProjectDetail, UserOption } from "../../lib/api";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  clients?: Client[];
  users?: UserOption[];
  project?: ProjectDetail;
};

function SubmitButton({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  return <button className="btn" type="submit" disabled={pending}>{pending ? "Guardando…" : editing ? "Guardar cambios" : "Crear proyecto"}</button>;
}

export function ProjectForm({ action, clients = [], users = [], project }: Props) {
  const editing = Boolean(project);
  return <form action={action} className="card formCard">
    <div className="formGrid">
      <label className="fieldGroup" htmlFor="nombre">Nombre del proyecto
        <input className="field" id="nombre" name="nombre" defaultValue={project?.nombre} required maxLength={160} />
      </label>
      {!editing && <label className="fieldGroup" htmlFor="clienteId">Empresa cliente
        <select className="field" id="clienteId" name="clienteId" required defaultValue=""><option value="" disabled>Selecciona una empresa</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.nombre}</option>)}</select>
      </label>}
      {!editing && <label className="fieldGroup" htmlFor="responsableId">Responsable principal
        <select className="field" id="responsableId" name="responsableId" required defaultValue=""><option value="" disabled>Selecciona un responsable</option>{users.map((user) => <option key={user.id} value={user.id}>{user.nombre} · {user.correo}</option>)}</select>
      </label>}
      <label className="fieldGroup" htmlFor="estado">Estado
        <select className="field" id="estado" name="estado" defaultValue={project?.estado ?? "PLANNED"}><option value="PLANNED">Pendiente</option><option value="ACTIVE">En progreso</option><option value="ON_HOLD">Pausado</option><option value="COMPLETED">Finalizado</option><option value="CANCELLED">Cancelado</option></select>
      </label>
      <label className="fieldGroup" htmlFor="fechaInicio">Fecha de inicio
        <input className="field" id="fechaInicio" name="fechaInicio" type="date" defaultValue={project?.fechaInicio?.slice(0, 10) ?? ""} />
      </label>
      <label className="fieldGroup" htmlFor="fechaFinEstimada">Fecha final estimada
        <input className="field" id="fechaFinEstimada" name="fechaFinEstimada" type="date" defaultValue={project?.fechaFinEstimada?.slice(0, 10) ?? ""} />
      </label>
      <label className="fieldGroup" htmlFor="descripcion">Descripción
        <textarea className="field" id="descripcion" name="descripcion" defaultValue={project?.descripcion ?? ""} maxLength={5000} rows={5} />
      </label>
    </div>
    <div className="actions"><SubmitButton editing={editing} /></div>
  </form>;
}

