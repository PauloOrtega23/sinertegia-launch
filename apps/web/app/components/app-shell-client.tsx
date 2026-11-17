"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { BrandMark } from "./brand-mark";
import { UiIcon } from "./ui-icon";
import { RouteToasts } from "./route-toasts";
import { SessionRefresher } from "./session-refresher";

const links = [
  {href:"/dashboard",label:"Dashboard",icon:"home",group:"main"},
  {href:"/clients",label:"Clientes",icon:"clients",group:"main"},
  {href:"/projects",label:"Proyectos",icon:"projects",group:"main"},
  {href:"/tasks",label:"Mis tareas",icon:"tasks",group:"main"},
  {href:"/requests",label:"Solicitudes",icon:"mail",group:"main"},
  {href:"/chat",label:"Chat interno",icon:"chat",group:"management"},
  {href:"/productivity",label:"Productividad",icon:"chart",group:"management"},
  {href:"/reports",label:"Reportes",icon:"reports",group:"management"},
  {href:"/deliverables",label:"Entregables",icon:"folder",group:"management"},
  {href:"/agenda",label:"Agenda",icon:"calendar",group:"management"},
  {href:"/meetings",label:"Reuniones",icon:"calendar",group:"management"},
  {href:"/notifications",label:"Notificaciones",icon:"bell",group:"management"},
  {href:"/users",label:"Usuarios y permisos",icon:"users",group:"management",admin:true},
] as const;
const mobileHrefs=new Set(["/dashboard","/clients","/projects","/tasks","/requests","/agenda"]);

export function AppShellClient({ children, user }: { children:ReactNode; user:{nombre:string;roles:string[];puedeCrearProyectos:boolean} }) {
  const pathname=usePathname();
  const isAdmin=user.roles.includes("ADMIN");
  // La lista refleja permisos efectivos de acceso a los apartados, no sustituye las ACL de NestJS.
  const allowed=links.filter(link => !("admin" in link && link.admin && !isAdmin));
  const mobile=allowed.filter(link=>mobileHrefs.has(link.href));
  const active=(href:string)=>pathname===href||pathname.startsWith(`${href}/`);
  const section=allowed.find(link=>active(link.href));
  const initials=user.nombre.trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0).toUpperCase()).join("") || "SL";
  const roleLabel=isAdmin?"Administrador":"Integrante";
  const renderNav=(group:"main"|"management")=>allowed.filter(link=>link.group===group).map(link=><Link key={link.href} href={link.href} className={active(link.href)?"active":""} aria-current={active(link.href)?"page":undefined}><UiIcon name={link.icon}/><span>{link.label}</span></Link>);
  return <div className="shell shellV3">
    <SessionRefresher />
    <aside className="sidebar sidebarV3">
      <div className="sidebarIdentity"><BrandMark inverse /><p className="sidebarMeta">PLATAFORMA DE GESTIÓN</p></div>
      <nav className="nav navV3" aria-label="Navegación principal">
        <span className="navLabel">PRINCIPAL</span>
        {renderNav("main")}
        <span className="navLabel navLabelSecondary">GESTIÓN Y SEGUIMIENTO</span>
        {renderNav("management")}
        <span className="navLabel navLabelSecondary">MIS ACCESOS</span>
        <Link href="/projects?scope=lead" className="navShortcut"><UiIcon name="projects"/><span>A mi cargo</span></Link>
        <Link href="/projects?scope=member" className="navShortcut"><UiIcon name="users"/><span>Donde participo</span></Link>
      </nav>
      <div className="sidebarBottom"><div className="sidebarSignal"><span/><div><strong>Conexión protegida</strong><small>{isAdmin?"Administración":"Espacio del integrante"}</small></div></div>
      <form method="POST" action="/api/auth/logout" className="logout"><button className="linkButton" type="submit">Cerrar sesión <UiIcon name="arrow" size={14}/></button></form></div>
    </aside>
    <main className="content contentV3" id="contenido-principal">
      <Suspense fallback={null}><RouteToasts /></Suspense>
      <header className="topbar topbarV3">
        <div className="crumb"><Link href="/dashboard" aria-label="Ir al Dashboard"><UiIcon name="home" size={15}/></Link><span className="crumbDivider">/</span><span>{section?.label ?? "Espacio de trabajo"}</span></div>
        <div className="topbarActions">
          <form method="GET" action="/projects" className="topbarSearch" role="search"><UiIcon name="search" size={16}/><input name="q" aria-label="Buscar proyectos" placeholder="Buscar proyectos..." maxLength={160}/><button type="submit" aria-label="Buscar proyectos"><UiIcon name="arrow" size={15}/></button></form>
          <Link className="topbarNotification" href="/notifications" aria-label="Ver notificaciones"><UiIcon name="bell" size={17}/></Link>
          <div className="topbarIdentity" role="group" aria-label={`Perfil de ${user.nombre}, ${roleLabel}`}><span className="userDot userDotV3" aria-hidden="true">{initials}</span><span className="topbarIdentityText"><strong className="topbarUser" title={user.nombre}>{user.nombre}</strong><small>{roleLabel}</small></span></div>
        </div>
      </header>
      {children}
      <footer className="appFooter"><span>Sinertegia Launch <b>·</b> Centro de operaciones</span><span>Gestión interna de proyectos</span></footer>
    </main>
    <nav className="mobileNav" aria-label="Navegación móvil">{mobile.map(link=><Link key={link.href} href={link.href} className={active(link.href)?"active":""}><UiIcon name={link.icon}/><span>{link.label}</span></Link>)}</nav>
  </div>;
}
