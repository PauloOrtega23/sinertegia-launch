"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
const links = [["/dashboard", "Resumen"], ["/clients", "Clientes"], ["/projects", "Proyectos"], ["/tasks", "Tareas"]] as const;
export function AppShell({ children }: { children: ReactNode }) { const pathname = usePathname(); return <div className="shell"><aside className="sidebar"><div className="brand">Sinertegia <span>Launch</span></div><p className="muted small">Panel de proyectos</p><nav className="nav" aria-label="Navegación principal">{links.map(([href, label]) => <Link key={href} href={href} className={pathname === href ? "active" : ""}>{label}</Link>)}</nav><form method="POST" action="/api/auth/logout" className="logout"><button className="linkButton" type="submit">Cerrar sesión</button></form></aside><main className="content">{children}</main></div>; }
