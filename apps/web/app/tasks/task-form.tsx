"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import type { ProjectDetail } from "../../lib/api";

function Submit(){const{pending}=useFormStatus();return <button className="btn" type="submit" disabled={pending}>{pending?"Guardando tarea…":"Guardar tarea"}</button>;}
export function TaskForm({project,action,parentId,parentTitle}:{project:ProjectDetail;action:(formData:FormData)=>void|Promise<void>;parentId?:string;parentTitle?:string}){
  const members=project.miembros.map(item=>item.usuario);
  const [responsible,setResponsible]=useState("");
  const [collaborators,setCollaborators]=useState<string[]>([]);
  return <form action={action} className="card formCard taskFriendlyForm"><input type="hidden" name="proyectoId" value={project.id}/>{parentId&&<input type="hidden" name="parentId" value={parentId}/>}
    <div className="taskFormIntro"><span className="taskStep">01</span><div><h2>{parentId?"Información de la subtarea":"¿Qué se necesita hacer?"}</h2><p>Describe el resultado esperado y elige a quién corresponde. Los campos no marcados son opcionales.</p></div></div>
    <div className="formGrid"><label className="fieldGroup">Título de la tarea <span aria-hidden="true">*</span><input className="field" name="titulo" required maxLength={160} placeholder="Ej. Diseñar piezas para redes sociales"/></label><label className="fieldGroup">Prioridad<select className="field" name="prioridad" defaultValue="MEDIUM"><option value="LOW">Baja</option><option value="MEDIUM">Media</option><option value="HIGH">Alta</option><option value="URGENT">Urgente</option></select></label><label className="fieldGroup fieldFull">Descripción<textarea className="field" name="descripcion" rows={3} maxLength={5000} placeholder="¿Qué debe entregarse y qué se considera terminado?"/></label></div>
    <div className="taskFormIntro"><span className="taskStep">02</span><div><h2>¿Quién participa?</h2><p>Puede quedar sin responsable y asignarse después. Un responsable no se repite como colaborador.</p></div></div>
    <div className="formGrid"><label className="fieldGroup">Responsable principal<select className="field" name="responsableId" value={responsible} onChange={event=>{const id=event.target.value;setResponsible(id);setCollaborators(prev=>prev.filter(item=>item!==id));}}><option value="">Sin asignar por ahora</option>{members.map(member=><option key={member.id} value={member.id}>{member.nombre}</option>)}</select></label><fieldset className="taskCollaborators"><legend>Colaboradores (opcional)</legend>{members.length?<div className="taskMemberChoices">{members.map(member=><label key={member.id}><input type="checkbox" name="colaboradorIds" value={member.id} checked={collaborators.includes(member.id)} disabled={member.id===responsible} onChange={event=>setCollaborators(current=>event.target.checked?[...current,member.id]:current.filter(id=>id!==member.id))}/><span>{member.nombre}</span></label>)}</div>:<p className="muted">El proyecto aún no tiene integrantes activos.</p>}</fieldset></div>
    <div className="taskFormIntro"><span className="taskStep">03</span><div><h2>Fechas de planificación</h2><p>Puedes dejarlas vacías y definirlas posteriormente. El inicio no puede superar el fin estimado.</p></div></div>
    <div className="formGrid"><label className="fieldGroup">Inicio<input className="field" type="date" name="fechaInicio"/></label><label className="fieldGroup">Fin estimado<input className="field" type="date" name="fechaFinEstimada"/></label><label className="fieldGroup">Fecha límite<input className="field" type="date" name="fechaLimite"/></label></div>
    <footer className="taskFormFooter"><span>Las subtareas y dependencias se agregan después de crear la tarea.</span><Submit/></footer>
  </form>;
}
