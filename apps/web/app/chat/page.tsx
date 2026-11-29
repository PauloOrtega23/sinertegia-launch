import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { PageHeader } from "../components/page-header";
import { UiIcon } from "../components/ui-icon";
import { getChatUnread, getGeneralChat, getMe, getTasks } from "../../lib/api";
import { RealtimeChat } from "../components/realtime-chat";

export default async function ChatPage({searchParams}: {searchParams: Promise<{message?:string;error?:string}>}) {
  const [query,user,{data},unread,tasks]=await Promise.all([searchParams,getMe(),getGeneralChat(),getChatUnread(),getTasks()]);
  const socketUrl=process.env.API_SOCKET_URL??new URL(process.env.API_BASE_URL!).origin;
  return <AppShell><div className="approvedChat">
    <PageHeader eyebrow="Colaboración interna" title="Chat interno" description="Comunicación en tiempo real dentro del equipo y de las tareas donde participas."/>
    {query.message&&<p className="notice routeFlashFallbackV6" role="status">{query.message}</p>}
    {query.error&&<p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}
    <div className="approvedChatLayout">
      <aside className="approvedChatRail"><div className="approvedChatRailHeading"><div><h2>Conversaciones</h2><p>Canales dentro de tu alcance</p></div><span>{unread.total}</span></div>
        <nav aria-label="Canales disponibles"><div className="approvedChatGroupLabel">General</div><Link className="approvedChatChannel active" href="/chat" aria-current="page"><span><UiIcon name="users" size={17}/></span><div><strong>Equipo Sinertegia</strong><small>Canal general del equipo</small></div>{unread.conversations.GENERAL>0&&<b>{unread.conversations.GENERAL}</b>}</Link>
        <div className="approvedChatGroupLabel">Chats de tarea</div>{tasks.data.length?tasks.data.slice(0,12).map(task=><Link className="approvedChatChannel" href={`/tasks/${task.id}#task-tab-chat`} key={task.id}><span><UiIcon name="tasks" size={17}/></span><div><strong>{task.titulo}</strong><small>{task.proyecto.nombre}</small></div><UiIcon name="arrow" size={14}/></Link>):<p className="approvedChatRailEmpty">Tus chats de tarea aparecerán cuando tengas una asignación o colaboración.</p>}</nav>
        <div className="approvedChatRailFooter"><Link href="/tasks">Ver todas mis tareas <UiIcon name="arrow" size={14}/></Link></div>
      </aside>
      <div className="approvedChatConversation"><RealtimeChat socketUrl={socketUrl} room={{scope:"GENERAL"}} initialMessages={data} userId={user.id} title="Equipo Sinertegia"/></div>
    </div>
  </div></AppShell>;
}
