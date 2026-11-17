"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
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
  const [collapsed,setCollapsed]=useState(false);
  const [drawerOpen,setDrawerOpen]=useState(false);
  const drawerCloseRef=useRef<HTMLButtonElement>(null);
  const drawerTriggerRef=useRef<HTMLButtonElement>(null);
  const isAdmin=user.roles.includes("ADMIN");
  const allowed=links.filter(link => !("admin" in link && link.admin && !isAdmin));
  const mobile=allowed.filter(link=>mobileHrefs.has(link.href));
  const active=(href:string)=>pathname===href||pathname.startsWith(`${href}/`);
  const section=allowed.find(link=>active(link.href));
  const initials=user.nombre.trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0).toUpperCase()).join("") || "SL";
  const roleLabel=isAdmin?"Administrador":"Integrante";

  useEffect(()=>{
    setCollapsed(window.localStorage.getItem("sinertegia.sidebar.collapsed")==="true");
  },[]);
  useEffect(()=>{setDrawerOpen(false);},[pathname]);
  useEffect(()=>{
    if(!drawerOpen)return;
    const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape"){setDrawerOpen(false);drawerTriggerRef.current?.focus();}};
    document.addEventListener("keydown",onKey);
    document.body.style.overflow="hidden";
    drawerCloseRef.current?.focus();
    return()=>{document.removeEventListener("keydown",onKey);document.body.style.overflow="";previous?.focus();};
  },[drawerOpen]);

  const toggleCollapsed=()=>setCollapsed(value=>{
    const next=!value;
    window.localStorage.setItem("sinertegia.sidebar.collapsed",String(next));
    return next;
  });
  const renderNav=(group:"main"|"management")=>allowed.filter(link=>link.group===group).map(link=><Link key={link.href} href={link.href} className={active(link.href)?"active":""} aria-current={active(link.href)?"page":undefined} aria-label={link.label} title={collapsed?link.label:undefined}><UiIcon name={link.icon}/><span className="navText">{link.label}</span></Link>);

  return <div className={`shell shellV3 approvedShell${collapsed?" sidebarCollapsed":""}${drawerOpen?" sidebarDrawerOpen":""}`}>
    <SessionRefresher />
    {drawerOpen&&<button className="sidebarBackdrop" type="button" aria-label="Cerrar menú" onClick={()=>setDrawerOpen(false)}/>}
    <aside className="sidebar sidebarV3" id="sidebar-navigation" aria-label="Menú principal">
      <div className="sidebarIdentity"><div className="sidebarBrandCrop"><BrandMark inverse /></div><p className="sidebarMeta">PLATAFORMA DE GESTIÓN</p><button ref={drawerCloseRef} className="sidebarDrawerClose" type="button" onClick={()=>setDrawerOpen(false)} aria-label="Cerrar menú"><span aria-hidden="true">×</span></button></div>
      <nav className="nav navV3" aria-label="Navegación principal">
        <span className="navLabel">PRINCIPAL</span>
        {renderNav("main")}
        <span className="navLabel navLabelSecondary">GESTIÓN Y SEGUIMIENTO</span>
        {renderNav("management")}
        <span className="navLabel navLabelSecondary">MIS ACCESOS</span>
        <Link href="/projects?scope=lead" className="navShortcut" aria-label="Proyectos a mi cargo" title={collapsed?"A mi cargo":undefined}><UiIcon name="projects"/><span className="navText">A mi cargo</span></Link>
        <Link href="/projects?scope=member" className="navShortcut" aria-label="Proyectos donde participo" title={collapsed?"Donde participo":undefined}><UiIcon name="users"/><span className="navText">Donde participo</span></Link>
      </nav>
      <div className="sidebarBottom">
        <div className="sidebarSignal"><span/><div><strong>Conexión protegida</strong><small>{isAdmin?"Administración":"Espacio del integrante"}</small></div></div>
        <form method="POST" action="/api/auth/logout" className="logout"><button className="linkButton" type="submit" title={collapsed?"Cerrar sesión":undefined}><span className="navText">Cerrar sesión</span><UiIcon name="arrow" size={14}/></button></form>
        <button className="sidebarCollapseButton" type="button" onClick={toggleCollapsed} aria-expanded={!collapsed} aria-label={collapsed?"Expandir menú lateral":"Colapsar menú lateral"} title={collapsed?"Expandir menú":"Colapsar menú"}><UiIcon name="arrow" size={15}/><span className="navText">{collapsed?"Expandir":"Colapsar"}</span></button>
      </div>
    </aside>
    <main className="content contentV3" id="contenido-principal">
      <Suspense fallback={null}><RouteToasts /></Suspense>
      <header className="topbar topbarV3">
        <div className="topbarStart"><button ref={drawerTriggerRef} className="sidebarDrawerTrigger" type="button" onClick={()=>setDrawerOpen(true)} aria-expanded={drawerOpen} aria-controls="sidebar-navigation" aria-label="Abrir menú"><UiIcon name="list" size={19}/></button><div className="crumb"><Link href="/dashboard" aria-label="Ir al Dashboard"><UiIcon name="home" size={15}/></Link><span className="crumbDivider">/</span><span>{section?.label ?? "Espacio de trabajo"}</span></div></div>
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
