"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DashboardActivityItem,
  DashboardFeedItem,
  DashboardFeedResponse,
  DashboardFeedSection,
  DashboardMeetingItem,
  DashboardProjectItem,
  DashboardRequestItem,
  Task,
} from "../../lib/api";
import { entityHref, hasMoreItems, readableAction } from "../../lib/dashboard-preview";
import { taskUrgency, taskUrgencyLabel } from "../../lib/work-priorities";
import { UiIcon } from "./ui-icon";

const priorityNames: Record<string, string> = { LOW: "Baja", MEDIUM: "Media", HIGH: "Alta", URGENT: "Urgente" };
const projectStates: Record<string, string> = { DRAFT: "Borrador", PLANNED: "Planeado", ACTIVE: "Activo", ON_HOLD: "En pausa", COMPLETED: "Finalizado", CANCELLED: "Cancelado" };
const requestStates: Record<string, string> = { PENDING: "Pendiente", IN_PROGRESS: "En proceso", OPEN: "Abierta", IN_REVIEW: "En revisión" };
const sectionIcons: Record<DashboardFeedSection, "tasks"|"projects"|"calendar"|"folder"|"activity"> = {
  myTasks: "tasks", attentionProjects: "projects", priorityTasks: "tasks", meetings: "calendar", requests: "folder", activity: "activity",
};

const dateTime = (value: string) => new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Mexico_City", dateStyle: "medium", timeStyle: "short",
}).format(new Date(value));
const dateOnly = (value: string) => new Intl.DateTimeFormat("es-MX", {
  timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
}).format(new Date(value));

type Props = {
  section: DashboardFeedSection;
  eyebrow: string;
  title: string;
  description?: string;
  emptyText: string;
  initialItems: DashboardFeedItem[];
  total: number;
  referenceNow: string;
  className?: string;
  destination?: { href: string; label: string };
};

function FeedRow({ item, section, referenceNow, inModal = false }: {
  item: DashboardFeedItem; section: DashboardFeedSection; referenceNow: string; inModal?: boolean;
}) {
  if (section === "myTasks" || section === "priorityTasks") {
    const task = item as Task;
    const urgency = taskUrgency(task, new Date(referenceNow));
    return <li className="dashboardPreviewRow dashboardTaskPreviewRow">
      <span className={`dashboardPriorityDot ${urgency ? `is${urgency}` : ""}`} aria-hidden="true" />
      <div className="dashboardPreviewMain"><Link href={`/tasks/${task.id}`}>{task.titulo}</Link><small><Link href={`/projects/${task.proyecto.id}?tab=tasks`}>{task.proyecto.nombre}</Link> · {task.responsableMiembro?.usuario.nombre ?? "Sin responsable"}</small></div>
      <div className="dashboardPreviewMeta"><span className={`priorityTag priority${task.prioridad}`}>{priorityNames[task.prioridad] ?? task.prioridad}</span><span className={`workDue ${urgency ? `workDue${urgency}` : ""}`}>{taskUrgencyLabel(task, new Date(referenceNow))}</span></div>
    </li>;
  }
  if (section === "attentionProjects") {
    const project = item as DashboardProjectItem;
    return <li className="dashboardPreviewRow"><span className="workListIcon"><UiIcon name="projects" /></span><div className="dashboardPreviewMain"><Link href={`/projects/${project.id}?tab=tasks`}>{project.nombre}</Link><small>{project.cliente} · {project.totalTareas} tareas</small></div><span className={`statusBadge projectStatus projectStatus${project.estado}`}>{projectStates[project.estado] ?? project.estado}</span></li>;
  }
  if (section === "meetings") {
    const meeting = item as DashboardMeetingItem;
    const start = new Date(meeting.iniciaEn);
    return <li className="dashboardPreviewRow"><span className="dateTile"><strong>{new Intl.DateTimeFormat("es-MX", { day: "numeric", timeZone: "America/Mexico_City" }).format(start)}</strong><small>{new Intl.DateTimeFormat("es-MX", { month: "short", timeZone: "America/Mexico_City" }).format(start)}</small></span><div className="dashboardPreviewMain"><Link href="/meetings">{meeting.titulo}</Link><small><Link href={`/projects/${meeting.proyecto.id}`}>{meeting.proyecto.nombre}</Link> · {dateTime(meeting.iniciaEn)}</small></div></li>;
  }
  if (section === "requests") {
    const request = item as DashboardRequestItem;
    return <li className="dashboardPreviewRow"><span className="workListIcon"><UiIcon name="folder" /></span><div className="dashboardPreviewMain"><Link href={`/requests/${request.id}`}>{request.titulo}</Link><small><Link href={`/projects/${request.proyecto.id}`}>{request.proyecto.nombre}</Link> · {dateOnly(request.updatedAt)}</small></div><span className={`statusBadge requestStatus${request.estado}`}>{requestStates[request.estado] ?? request.estado}</span></li>;
  }
  const activity = item as DashboardActivityItem;
  const href = entityHref(activity.entidadTipo, activity.entidadId);
  return <li className="dashboardPreviewRow dashboardActivityRow"><span className="activityDot" aria-hidden="true"/><div className="dashboardPreviewMain"><strong>{activity.actor ?? "Sistema"}</strong><small>{readableAction(activity.accion)}</small><span>{href ? <Link href={href}>{activity.entidadTipo}</Link> : activity.entidadTipo} · {dateTime(activity.createdAt)}</span></div>{inModal && href && <Link className="dashboardRowArrow" href={href} aria-label={`Abrir ${activity.entidadTipo}`}><UiIcon name="arrow" size={15}/></Link>}</li>;
}

export function DashboardPreviewCard({ section, eyebrow, title, description, emptyText, initialItems, total, referenceNow, className = "operationPanel", destination }: Props) {
  const visibleItems = initialItems.slice(0, 3);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<DashboardFeedItem[]>(visibleItems);
  const [meta, setMeta] = useState({ page: 0, pageSize: 10, total, totalPages: Math.max(1, Math.ceil(total / 10)) });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const loadPage = useCallback(async (page: number, replace: boolean, signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ section, page: String(page), pageSize: "10" });
      const response = await fetch(`/api/dashboard/feed?${params.toString()}`, { cache: "no-store", signal });
      if (!response.ok) throw new Error(response.status === 401 ? "Tu sesión expiró. Vuelve a iniciar sesión." : "No fue posible cargar los registros.");
      const payload = await response.json() as DashboardFeedResponse;
      setItems((current) => {
        const next = replace ? payload.data : [...current, ...payload.data];
        return [...new Map(next.map((entry) => [entry.id, entry])).values()];
      });
      setMeta(payload.meta);
    } catch (loadError) {
      if ((loadError as Error).name !== "AbortError") setError((loadError as Error).message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [section]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const controller = new AbortController();
    void loadPage(1, true, controller.signal);
    return () => {
      controller.abort();
      document.documentElement.style.overflow = previousOverflow;
    };
  }, [open, loadPage]);

  const close = () => dialogRef.current?.close();
  const afterClose = () => {
    setOpen(false);
    setError(null);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };
  const more = hasMoreItems(total, visibleItems.length);

  return <>
    <article className={`${className} dashboardPreviewCard`}>
      <div className="panelHeading dashboardPreviewHeading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{description && <p className="dashboardPanelDesc">{description}</p>}</div><UiIcon name={sectionIcons[section]}/></div>
      {visibleItems.length ? <ul className="dashboardPreviewList">{visibleItems.map((item) => <FeedRow key={item.id} item={item} section={section} referenceNow={referenceNow}/>)}</ul> : <div className="compactEmpty light dashboardCompactEmpty">{emptyText}</div>}
      <footer className="dashboardPreviewFooter">{more ? <button ref={triggerRef} type="button" className="dashboardMoreButton" onClick={() => { setItems(visibleItems); setMeta({ page: 0, pageSize: 10, total, totalPages: Math.max(1, Math.ceil(total / 10)) }); setOpen(true); }}>Ver más <span>{total}</span></button> : destination ? <Link className="dashboardSectionLink" href={destination.href}>{destination.label} <UiIcon name="arrow" size={15}/></Link> : <span className="dashboardPreviewFooterSpacer" aria-hidden="true"/>}</footer>
    </article>
    <dialog ref={dialogRef} className="dashboardFeedDialog" aria-labelledby={`dashboard-feed-${section}`} onCancel={(event) => { event.preventDefault(); close(); }} onClose={afterClose} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="dashboardFeedDialogSurface">
        <header><div><span className="eyebrow">Vista completa autorizada</span><h2 id={`dashboard-feed-${section}`}>{title}</h2><p>{meta.total} {meta.total === 1 ? "registro disponible" : "registros disponibles"}</p></div><button type="button" className="dashboardDialogClose" onClick={close} autoFocus aria-label="Cerrar ventana">×</button></header>
        <div className="dashboardFeedDialogBody">
          {error && <div className="dashboardFeedError" role="alert"><p>{error}</p><button type="button" className="btn btnSecondary" onClick={() => void loadPage(1, true)}>Reintentar</button></div>}
          {!error && items.length > 0 && <ul className="dashboardFeedFullList">{items.map((item) => <FeedRow key={item.id} item={item} section={section} referenceNow={referenceNow} inModal/>)}</ul>}
          {!error && !loading && items.length === 0 && <div className="compactEmpty light">{emptyText}</div>}
          {loading && <div className="dashboardFeedLoading" role="status"><span aria-hidden="true"/>Cargando registros…</div>}
        </div>
        <footer><span>Mostrando {items.length} de {meta.total}</span>{meta.page < meta.totalPages && <button type="button" className="btn btnSecondary" disabled={loading} onClick={() => void loadPage(meta.page + 1, false)}>Cargar más</button>}{destination && <Link className="btn" href={destination.href}>{destination.label}</Link>}</footer>
      </div>
    </dialog>
  </>;
}
