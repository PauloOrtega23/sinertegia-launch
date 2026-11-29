import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { PageHeader } from "../components/page-header";
import { UiIcon } from "../components/ui-icon";
import { getAgenda, type AgendaItem } from "../../lib/api";
import {
  calendarDays, formatCalendarTitle, isValidDay, itemCalendarDate, itemOccursOnDay, navigateCalendar,
  todayInMexico, visibleRange, type AgendaCategory, type AgendaView,
} from "../../lib/agenda-calendar";

const typeLabels: Record<AgendaCategory, string> = {
  all: "Todo", projects: "Proyectos", tasks: "Tareas", events: "Eventos",
};
const viewLabels: Record<AgendaView, string> = {
  month: "Mes", week: "Semana", day: "Día", list: "Lista",
};
const itemLabels: Record<AgendaItem["type"], string> = {
  PROJECT: "Proyecto", TASK: "Tarea", EVENT: "Evento",
};
const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function agendaHref({ view, day, type }: { view: AgendaView; day: string; type: AgendaCategory }) {
  const params = new URLSearchParams({ view, date: day });
  if (type !== "all") params.set("type", type);
  return `/agenda?${params.toString()}`;
}

function AgendaEntry({ item }: { item: AgendaItem }) {
  return <Link href={item.href} className={`agendaEvent agendaEvent${item.type}`} title={`${itemLabels[item.type]}: ${item.title} · ${item.context}`}>
    <span className="agendaEventKind">{itemLabels[item.type]}</span>
    <span className="agendaEventTitle">{item.title}</span>
  </Link>;
}

function AgendaCalendar({ view, day, type, items }: {
  view: "month" | "week" | "day"; day: string; type: AgendaCategory; items: AgendaItem[];
}) {
  const dates = calendarDays(view, day);
  const byDate = new Map<string, AgendaItem[]>();
  for (const date of dates) byDate.set(date, []);
  for (const item of items) {
    for (const date of dates) if (itemOccursOnDay(item, date)) byDate.get(date)!.push(item);
  }
  const today = todayInMexico();
  return <div className={`agendaCalendar agendaCalendar${view}`}>
    {view !== "day" && <div className="agendaWeekdays" aria-hidden="true">{weekdays.map(label => <span key={label}>{label}</span>)}</div>}
    <div className="agendaCalendarGrid" role="group" aria-label={`Calendario en vista ${viewLabels[view].toLowerCase()}`}>
      {dates.map(date => {
        const dailyItems = byDate.get(date) ?? [];
        const outsideMonth = view === "month" && date.slice(0, 7) !== day.slice(0, 7);
        const formatted = new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${date}T00:00:00Z`));
        return <section key={date} className={`agendaDay ${outsideMonth ? "agendaDayOutside" : ""} ${date === today ? "agendaDayToday" : ""}`} aria-label={`${formatted}${date === today ? ", hoy" : ""}`}>
          <div className="agendaDayHeading">
            <Link href={agendaHref({ view: "day", day: date, type })} aria-label={`Abrir agenda del ${formatted}`} className="agendaDayNumber">{Number(date.slice(-2))}</Link>
            {date === today && <span className="agendaTodayLabel">Hoy</span>}
          </div>
          <div className="agendaDayItems">
            {dailyItems.length ? dailyItems.slice(0, view === "month" ? 3 : undefined).map(item => <AgendaEntry key={`${item.type}-${item.id}`} item={item} />) : view === "day" ? <p className="agendaNoActivity">No hay actividades para este día.</p> : null}
            {view === "month" && dailyItems.length > 3 && <Link className="agendaMoreLink" href={agendaHref({ view: "day", day: date, type })}>+ {dailyItems.length - 3} actividades</Link>}
          </div>
        </section>;
      })}
    </div>
    <p className="agendaTimeZoneNote">Fechas y horas de eventos en horario de Ciudad de México. Los vencimientos se muestran según su fecha registrada.</p>
  </div>;
}

function AgendaList({ items }: { items: AgendaItem[] }) {
  return <div className="agendaTimeline">{items.length ? items.map((item, index) => <article key={`${item.type}-${item.id}`}>
    <div className="agendaDate"><strong>{new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(`${itemCalendarDate(item)}T00:00:00.000Z`))}</strong>
      {item.type === "EVENT" && <span>{new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(new Date(item.start))}</span>}
    </div>
    <span className={`agendaLine ${index === items.length - 1 ? "last" : ""}`}><i /></span>
    <div className="agendaItem"><span>{itemLabels[item.type]}</span><Link href={item.href}>{item.title}</Link><p>{item.context}</p></div>
  </article>) : <div className="workspaceEmpty"><UiIcon name="calendar" size={32}/><h2>Sin actividades en el rango</h2><p>Amplía las fechas o cambia el tipo de elemento.</p></div>}</div>;
}

export default async function AgendaPage({ searchParams }: {
  searchParams: Promise<{ from?: string; to?: string; type?: string; view?: string; date?: string }>;
}) {
  const query = await searchParams;
  const view: AgendaView = Object.hasOwn(viewLabels, query.view ?? "") ? query.view as AgendaView : "month";
  const type: AgendaCategory = Object.hasOwn(typeLabels, query.type ?? "") ? query.type as AgendaCategory : "all";
  const day = isValidDay(query.date) ? query.date : todayInMexico();
  const defaultRange = visibleRange(view, day);
  const from = view === "list" && isValidDay(query.from) ? query.from : defaultRange.from;
  const to = view === "list" && isValidDay(query.to) ? query.to : defaultRange.to;
  const { items } = await getAgenda({ from, to, type });
  const previous = navigateCalendar(view, day, -1);
  const next = navigateCalendar(view, day, 1);

  return <AppShell>
    <PageHeader eyebrow="Planificación" title="Agenda" description="Calendario de fechas reales de proyectos, tareas y actividades dentro de tu alcance." />
    <section className="directorySurface agendaSurface">
      <div className="agendaHeader">
        <div className="agendaViewTabs" role="navigation" aria-label="Vista del calendario">
          {(Object.keys(viewLabels) as AgendaView[]).map(option => <Link key={option} href={agendaHref({ view: option, day, type })} className={option === view ? "active" : ""} aria-current={option === view ? "page" : undefined}>{viewLabels[option]}</Link>)}
        </div>
        <div className="agendaNavigate">
          <Link href={agendaHref({ view, day: previous, type })} aria-label="Periodo anterior" className="agendaNavArrow">‹</Link>
          <h2>{formatCalendarTitle(view, day)}</h2>
          <Link href={agendaHref({ view, day: next, type })} aria-label="Periodo siguiente" className="agendaNavArrow">›</Link>
          <Link href={agendaHref({ view, day: todayInMexico(), type })} className="agendaTodayButton">Hoy</Link>
        </div>
      </div>
      <form className="agendaFilters" method="get" action="/agenda">
        <input type="hidden" name="view" value={view}/><input type="hidden" name="date" value={day}/>
        {view === "list" && <><label>Desde<input type="date" name="from" defaultValue={from}/></label><label>Hasta<input type="date" name="to" defaultValue={to}/></label></>}
        <label>Tipo<select name="type" defaultValue={type}>{Object.entries(typeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <button className="btn" type="submit">Aplicar filtro</button>
        <span className="agendaCount" aria-live="polite">{items.length} {items.length === 1 ? "actividad" : "actividades"} en el periodo</span>
      </form>
      {view === "list" ? <AgendaList items={items}/> : <AgendaCalendar view={view} day={day} type={type} items={items}/>}
    </section>
  </AppShell>;
}
