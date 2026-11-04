import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { getMe, getProjects, getTasks } from "../../lib/api";

export default async function Dashboard() {
  const [me, projects, tasks] = await Promise.all([getMe(), getProjects(), getTasks()]);
  const pending = tasks.data.filter(task => task.estado !== "COMPLETED").length;
  return <AppShell><header><div className="kicker">Panel administrativo</div><h1>Bienvenido, {me.nombre}</h1><p className="muted">Información obtenida de la API central.</p></header>
    <section className="grid" style={{ margin: "28px 0" }}><div className="card"><span className="muted">Proyectos visibles</span><div className="stats">{projects.data.length}</div></div><div className="card"><span className="muted">Mis tareas</span><div className="stats">{tasks.data.length}</div></div><div className="card"><span className="muted">Pendientes propias</span><div className="stats">{pending}</div></div></section>
    <section className="card"><div className="sectionHeader"><h2>Acceso rápido</h2><Link className="btn" href="/tasks">Ver tareas</Link></div><p className="muted">Navega a clientes, proyectos y tareas para consultar los registros que permite tu rol.</p></section>
  </AppShell>;
}
