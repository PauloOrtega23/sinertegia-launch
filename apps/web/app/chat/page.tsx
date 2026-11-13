import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { PageHeader } from "../components/page-header";
import { UiIcon } from "../components/ui-icon";
import { getChatUnread, getGeneralChat, getMe } from "../../lib/api";
import { RealtimeChat } from "../components/realtime-chat";

export default async function ChatPage({searchParams}: {searchParams: Promise<{message?:string;error?:string}>}) {
  const [query, user, {data}, unread] = await Promise.all([searchParams, getMe(), getGeneralChat(), getChatUnread()]);
  const socketUrl = process.env.API_SOCKET_URL ?? new URL(process.env.API_BASE_URL!).origin;
  return <AppShell><div className="chatWorkspaceV6">
    <PageHeader eyebrow="Colaboración interna" title="Chat general" description="Comunícate en tiempo real con el equipo. Los chats privados de tareas se encuentran dentro de cada actividad." />
    {query.message && <p className="notice routeFlashFallbackV6" role="status">{query.message}</p>}
    {query.error && <p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}
    <div className="chatLayoutV6"><aside className="chatInfoV6"><div className="chatInfoHeroV6"><span className="chatInfoIconV6"><UiIcon name="chat" size={23}/></span><span className="detailLabel">Canal interno</span><h2>Equipo Sinertegia</h2><p>Un espacio para coordinar información general. Para conversar sobre un trabajo específico, abre el chat de su tarea.</p></div>
      <div className="chatQuickStatV6"><strong>{unread.total}</strong><span>Mensajes sin leer en tus conversaciones</span></div>
      <nav className="chatQuickLinksV6" aria-label="Accesos relacionados"><Link href="/tasks"><UiIcon name="tasks" size={16}/> Mis tareas <UiIcon name="arrow" size={15}/></Link><Link href="/projects"><UiIcon name="projects" size={16}/> Mis proyectos <UiIcon name="arrow" size={15}/></Link><Link href="/notifications"><UiIcon name="bell" size={16}/> Notificaciones <UiIcon name="arrow" size={15}/></Link></nav>
    </aside><div className="chatConversationV6"><RealtimeChat socketUrl={socketUrl} room={{scope:"GENERAL"}} initialMessages={data} userId={user.id} title="Conversación general"/></div></div>
  </div></AppShell>;
}
