"use client";

import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import type { ProjectDetail } from "../../lib/api";
import {
  initialTaskCreateState,
  validateTaskCreateDates,
  type TaskCreateAction,
  type TaskCreateFieldErrors,
} from "../../lib/task-create-input";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <span className="taskFieldError" id={id} role="alert">{message}</span>;
}

export function TaskForm({ project, action, parentId }: {
  project: ProjectDetail;
  action: TaskCreateAction;
  parentId?: string;
}) {
  const members = project.miembros.map((item) => item.usuario);
  const [state, formAction, pending] = useActionState(action, initialTaskCreateState);
  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [prioridad, setPrioridad] = useState("MEDIUM");
  const [responsible, setResponsible] = useState("");
  const [collaborators, setCollaborators] = useState<string[]>([]);
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFinEstimada, setFechaFinEstimada] = useState("");
  const [fechaLimite, setFechaLimite] = useState("");
  const [localErrors, setLocalErrors] = useState<TaskCreateFieldErrors>({});
  const endDateRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!state.values) return;
    setTitulo(state.values.titulo);
    setDescripcion(state.values.descripcion);
    setPrioridad(state.values.prioridad);
    setResponsible(state.values.responsableId);
    setCollaborators(state.values.colaboradorIds);
    setFechaInicio(state.values.fechaInicio);
    setFechaFinEstimada(state.values.fechaFinEstimada);
    setFechaLimite(state.values.fechaLimite);
  }, [state.values]);

  useEffect(() => {
    if (!pending) submittingRef.current = false;
  }, [pending]);

  const serverFieldError = (field: keyof TaskCreateFieldErrors, currentValue: string) => {
    if (!state.values || state.values[field] !== currentValue) return undefined;
    return state.fieldErrors[field];
  };
  const startError = localErrors.fechaInicio ?? serverFieldError("fechaInicio", fechaInicio);
  const endError = localErrors.fechaFinEstimada ?? serverFieldError("fechaFinEstimada", fechaFinEstimada);
  const limitError = localErrors.fechaLimite ?? serverFieldError("fechaLimite", fechaLimite);
  const titleError = serverFieldError("titulo", titulo);
  const descriptionError = serverFieldError("descripcion", descripcion);
  const priorityError = serverFieldError("prioridad", prioridad);

  function submit(event: FormEvent<HTMLFormElement>) {
    if (pending || submittingRef.current) {
      event.preventDefault();
      return;
    }
    const errors = validateTaskCreateDates(fechaInicio, fechaFinEstimada, fechaLimite);
    setLocalErrors(errors);
    if (Object.keys(errors).length) {
      event.preventDefault();
      requestAnimationFrame(() => endDateRef.current?.focus());
      return;
    }
    submittingRef.current = true;
  }

  return <form action={formAction} onSubmit={submit} className="card formCard taskFriendlyForm">
    <input type="hidden" name="proyectoId" value={project.id}/>
    {parentId && <input type="hidden" name="parentId" value={parentId}/>}
    {state.status === "error" && <p className="notice noticeError taskFormError" role="alert" aria-live="assertive">{state.message}</p>}
    <div className="taskFormIntro"><span className="taskStep">01</span><div><h2>{parentId ? "Información de la subtarea" : "¿Qué se necesita hacer?"}</h2><p>Describe el resultado esperado y elige a quién corresponde. Los campos no marcados son opcionales.</p></div></div>
    <div className="formGrid">
      <label className="fieldGroup" htmlFor="task-title">Título de la tarea <span aria-hidden="true">*</span>
        <input className="field" id="task-title" name="titulo" value={titulo} onChange={(event) => setTitulo(event.target.value)} required maxLength={160} placeholder="Ej. Diseñar piezas para redes sociales" aria-invalid={Boolean(titleError)} aria-describedby={titleError ? "task-title-error" : undefined}/>
        <FieldError id="task-title-error" message={titleError}/>
      </label>
      <label className="fieldGroup" htmlFor="task-priority">Prioridad
        <select className="field" id="task-priority" name="prioridad" value={prioridad} onChange={(event) => setPrioridad(event.target.value)} aria-invalid={Boolean(priorityError)} aria-describedby={priorityError ? "task-priority-error" : undefined}><option value="LOW">Baja</option><option value="MEDIUM">Media</option><option value="HIGH">Alta</option><option value="URGENT">Urgente</option></select>
        <FieldError id="task-priority-error" message={priorityError}/>
      </label>
      <label className="fieldGroup fieldFull" htmlFor="task-description">Descripción
        <textarea className="field" id="task-description" name="descripcion" value={descripcion} onChange={(event) => setDescripcion(event.target.value)} rows={3} maxLength={5000} placeholder="¿Qué debe entregarse y qué se considera terminado?" aria-invalid={Boolean(descriptionError)} aria-describedby={descriptionError ? "task-description-error" : undefined}/>
        <FieldError id="task-description-error" message={descriptionError}/>
      </label>
    </div>
    <div className="taskFormIntro"><span className="taskStep">02</span><div><h2>¿Quién participa?</h2><p>Puede quedar sin responsable y asignarse después. Un responsable no se repite como colaborador.</p></div></div>
    <div className="formGrid"><label className="fieldGroup" htmlFor="task-responsible">Responsable principal<select className="field" id="task-responsible" name="responsableId" value={responsible} onChange={(event) => { const id = event.target.value; setResponsible(id); setCollaborators((previous) => previous.filter((item) => item !== id)); }}><option value="">Sin asignar por ahora</option>{members.map((member) => <option key={member.id} value={member.id}>{member.nombre}</option>)}</select></label><fieldset className="taskCollaborators"><legend>Colaboradores (opcional)</legend>{members.length ? <div className="taskMemberChoices">{members.map((member) => <label key={member.id}><input type="checkbox" name="colaboradorIds" value={member.id} checked={collaborators.includes(member.id)} disabled={member.id === responsible} onChange={(event) => setCollaborators((current) => event.target.checked ? [...current, member.id] : current.filter((id) => id !== member.id))}/><span>{member.nombre}</span></label>)}</div> : <p className="muted">El proyecto aún no tiene integrantes activos.</p>}</fieldset></div>
    <div className="taskFormIntro"><span className="taskStep">03</span><div><h2>Fechas de planificación</h2><p>Puedes dejarlas vacías y definirlas posteriormente. El inicio no puede superar el fin estimado.</p></div></div>
    <div className="formGrid">
      <label className="fieldGroup" htmlFor="task-start">Inicio<input className="field" id="task-start" type="date" name="fechaInicio" value={fechaInicio} onChange={(event) => { setFechaInicio(event.target.value); setLocalErrors({}); }} aria-invalid={Boolean(startError)} aria-describedby={startError ? "task-start-error" : undefined}/><FieldError id="task-start-error" message={startError}/></label>
      <label className="fieldGroup" htmlFor="task-end">Fin estimado<input ref={endDateRef} className="field" id="task-end" type="date" name="fechaFinEstimada" value={fechaFinEstimada} onChange={(event) => { setFechaFinEstimada(event.target.value); setLocalErrors({}); }} aria-invalid={Boolean(endError)} aria-describedby={endError ? "task-end-error" : undefined}/><FieldError id="task-end-error" message={endError}/></label>
      <label className="fieldGroup" htmlFor="task-deadline">Fecha límite<input className="field" id="task-deadline" type="date" name="fechaLimite" value={fechaLimite} onChange={(event) => { setFechaLimite(event.target.value); setLocalErrors({}); }} aria-invalid={Boolean(limitError)} aria-describedby={limitError ? "task-deadline-error" : undefined}/><FieldError id="task-deadline-error" message={limitError}/></label>
    </div>
    <footer className="taskFormFooter"><span>Las subtareas y dependencias se agregan después de crear la tarea.</span><button className="btn" type="submit" disabled={pending} aria-disabled={pending}>{pending ? "Guardando tarea…" : "Guardar tarea"}</button></footer>
  </form>;
}
