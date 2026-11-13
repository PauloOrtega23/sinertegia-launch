import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { PageHeader } from "../components/page-header";
import { getMe, getMeetings } from "../../lib/api";
import { respondMeeting } from "./actions";

const states: Record<string, string> = {
  PROPOSED: "Esperando respuesta interna",
  COUNTERPROPOSED: "Alternativa pendiente del cliente",
  CONFIRMED: "Confirmada",
  REJECTED: "Rechazada",
};
const date = (value: string) => new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Mexico_City", dateStyle: "medium", timeStyle: "short",
}).format(new Date(value));
export default async function MeetingsPage({ searchParams }: {
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const [me, { data }, query] = await Promise.all([getMe(), getMeetings(), searchParams]);
  const canAdmin = me.roles.includes("ADMIN");
  return <AppShell>
    <PageHeader eyebrow="Colaboración con clientes" title="Reuniones" description="Propuestas de reuniones virtuales, respuestas internas y aceptación explícita de alternativas desde la cuenta cliente." />
    {query.message && <p className="notice routeFlashFallbackV6" role="status">{query.message}</p>}
    {query.error && <p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}
    <section className="meetingGrid">
      {data.length === 0 && <div className="directorySurface meetingEmpty"><h2>Sin propuestas de reuniones</h2><p>Cuando una cuenta cliente proponga una reunión para sus proyectos, aparecerá aquí.</p></div>}
      {data.map(item => {
        const canRespond = item.estado === "PROPOSED" && (canAdmin || item.proyecto.responsableId === me.id);
        return <article key={item.id} className="meetingCard directorySurface">
          <div className="meetingCardTop"><span className="detailLabel">{item.proyecto.cliente.nombre} · <Link href={`/projects/${item.proyecto.id}`}>{item.proyecto.nombre}</Link></span><span className={`meetingState meetingState${item.estado}`}>{states[item.estado] ?? item.estado}</span></div>
          <h2>{item.titulo}</h2>
          {item.descripcion && <p className="meetingDescription">{item.descripcion}</p>}
          <dl className="meetingFacts"><div><dt>Propuesto por</dt><dd>{item.propuestaPor.contacto.nombre}</dd></div><div><dt>Horario solicitado</dt><dd>{date(item.inicioPropuesto)} — {date(item.finPropuesto)}</dd></div>
            {item.inicioAlternativo && <div><dt>Alternativa del equipo</dt><dd>{date(item.inicioAlternativo)} — {date(item.finAlternativo!)}</dd></div>}
            {item.aceptadaPor && <div><dt>Alternativa aceptada por</dt><dd>{item.aceptadaPor.contacto.nombre}</dd></div>}
            {item.motivoRechazo && <div><dt>Motivo</dt><dd>{item.motivoRechazo}</dd></div>}
            {item.enlaceVirtual && item.estado === "CONFIRMED" && <div><dt>Reunión virtual</dt><dd><a href={item.enlaceVirtual} target="_blank" rel="noopener noreferrer">Abrir enlace seguro</a></dd></div>}
          </dl>
          {canRespond && <form action={respondMeeting.bind(null, item.id)} className="meetingForm">
            <h3>Responder propuesta</h3>
            <div className="meetingFormRow"><label>Inicio de alternativa · hora de Ciudad de México<input name="inicioAlternativo" type="datetime-local" /></label><label>Fin de alternativa · hora de Ciudad de México<input name="finAlternativo" type="datetime-local" /></label></div>
            <label>Enlace virtual (HTTPS, opcional)<input name="enlaceVirtual" type="url" placeholder="https://meet.example.com/..." maxLength={2048}/></label>
            <label>Motivo de rechazo (opcional)<textarea name="motivo" rows={2} maxLength={500} /></label>
            <div className="meetingActions"><button className="btn" type="submit" name="accion" value="ACCEPT">Aceptar horario</button><button className="btn btnSecondary" type="submit" name="accion" value="COUNTER">Proponer alternativa</button><button className="btn btnSecondary" type="submit" name="accion" value="REJECT">Rechazar</button></div>
            <p className="meetingHint">Una contrapropuesta no se considera confirmada hasta que la acepte la cuenta cliente desde Android.</p>
          </form>}
        </article>;
      })}
    </section>
  </AppShell>;
}
