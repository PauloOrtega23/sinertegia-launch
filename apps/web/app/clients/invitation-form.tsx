"use client";

import { useActionState } from "react";
import type { Contact } from "../../lib/api";
import type { InvitationActionState } from "./actions";

const initialState: InvitationActionState = {};

export function InvitationForm({ action, contacts }: { action: (state:InvitationActionState, formData:FormData) => Promise<InvitationActionState>; contacts:Contact[] }) {
  const [state, formAction, pending] = useActionState(action, initialState);
  return <section className="card tableCard formCard"><h2>Crear invitación de 24 horas</h2><p className="muted small">No hay proveedor de correo configurado. Las credenciales se muestran una sola vez para una entrega manual segura durante desarrollo.</p><form action={formAction} className="actions" style={{marginTop:16}}><label className="fieldGroup" style={{flex:"1 1 320px"}}>Contacto activo<select className="field" name="contactoId" required defaultValue=""><option value="" disabled>Selecciona un contacto</option>{contacts.filter((contact)=>contact.activo).map((contact)=><option key={contact.id} value={contact.id}>{contact.nombre} · {contact.correo}</option>)}</select></label><button className="btn" type="submit" disabled={pending || !contacts.some((contact)=>contact.activo)}>{pending ? "Generando…" : "Generar invitación"}</button></form>{state.error && <p className="notice noticeError" role="alert" style={{marginTop:16}}>{state.error}</p>}{state.activationToken && <div className="notice" role="status" style={{marginTop:16}}><strong>Invitación creada. Guarda estos datos ahora:</strong><p className="small" style={{wordBreak:"break-all",margin:"8px 0"}}>Token: <code>{state.activationToken}</code></p><p className="small" style={{margin:"8px 0"}}>Código: <code>{state.activationCode}</code></p><p className="small" style={{margin:0}}>Vence: {state.expiresAt ? new Date(state.expiresAt).toLocaleString("es-MX") : "en 24 horas"}. No se envió ningún correo.</p></div>}</section>;
}
