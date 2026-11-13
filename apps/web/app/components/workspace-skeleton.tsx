import { AppShell } from "./app-shell";

type SkeletonVariant = "dashboard" | "directory" | "project" | "task" | "chat" | "reports";
const titles: Record<SkeletonVariant, string> = {
  dashboard: "Preparando tu espacio de trabajo",
  directory: "Cargando registros",
  project: "Cargando espacio del proyecto",
  task: "Cargando detalle de la tarea",
  chat: "Conectando conversaciones",
  reports: "Preparando indicadores",
};

function Bone({ className = "" }: { className?: string }) {
  return <span className={`skeletonBoneV6 ${className}`} aria-hidden="true" />;
}

function PreviewSkeletonGrid({ count, className }: { count: number; className: string }) {
  return <div className={`skeletonPreviewGridV7 ${className}`}>{Array.from({ length: count }, (_, card) => <section className="skeletonPreviewCardV7" key={card}><Bone className="skeletonSectionTitleV6"/>{Array.from({ length: 3 }, (_, row) => <div className="skeletonPreviewRowV7" key={row}><Bone className="skeletonAvatarV6"/><div><Bone className="skeletonRowTitleV6"/><Bone className="skeletonRowCaptionV6"/></div></div>)}</section>)}</div>;
}

export function WorkspaceSkeleton({ variant }: { variant: SkeletonVariant }) {
  return <AppShell><div className={`workspaceSkeletonV6 skeletonVariant-${variant}`} role="status" aria-live="polite" aria-label={titles[variant]}>
    <span className="srOnly">{titles[variant]}</span>
    <header className="skeletonHeadingV6"><Bone className="skeletonKickerV6"/><Bone className="skeletonTitleV6"/><Bone className="skeletonSubTitleV6"/></header>
    {variant === "project" && <div className="skeletonTabbarV6">{Array.from({length:6},(_,i)=><Bone key={i} className="skeletonTabV6"/>)}</div>}
    {variant === "task" && <div className="skeletonSummaryV6">{Array.from({length:3},(_,i)=><div className="skeletonCardV6" key={i}><Bone className="skeletonLabelV6"/><Bone className="skeletonNumberV6"/></div>)}</div>}
    {variant === "dashboard" && <div className="skeletonSummaryV6 skeletonDashboardCountsV6">{Array.from({length:4},(_,i)=><div className="skeletonCardV6" key={i}><Bone className="skeletonLabelV6"/><Bone className="skeletonNumberV6"/></div>)}</div>}
    {variant === "reports" && <div className="skeletonSummaryV6 skeletonDashboardCountsV6">{Array.from({length:4},(_,i)=><div className="skeletonCardV6" key={i}><Bone className="skeletonLabelV6"/><Bone className="skeletonNumberV6"/></div>)}</div>}
    <div className="skeletonBodyV6">
      <section className="skeletonPanelV6"><Bone className="skeletonSectionTitleV6"/>{Array.from({length:variant === "chat" ? 5 : variant === "dashboard" ? 3 : 4},(_,i)=><div className="skeletonRowV6" key={i}><Bone className="skeletonAvatarV6"/><div><Bone className="skeletonRowTitleV6"/><Bone className="skeletonRowCaptionV6"/></div></div>)}</section>
      <section className="skeletonPanelV6 skeletonAsideV6"><Bone className="skeletonSectionTitleV6"/>{Array.from({length:3},(_,i)=><div className="skeletonMiniCardV6" key={i}><Bone className="skeletonRowTitleV6"/><Bone className="skeletonRowCaptionV6"/></div>)}</section>
    </div>
    {variant === "dashboard" && <><PreviewSkeletonGrid count={2} className="skeletonPreviewOperationsV7"/><PreviewSkeletonGrid count={3} className="skeletonPreviewSupportV7"/></>}
  </div></AppShell>;
}
