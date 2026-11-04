import { getMe, getProjects, getTasks } from "../../lib/api";

export default async function Dashboard() {
  const [me, projects, tasks] = await Promise.all([getMe(), getProjects(), getTasks()]);
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand">Sinertegia <span style={{color:"#8aabfa"}}>Launch</span></div>
      <p className="muted" style={{fontSize:12}}>Panel de proyectos</p>
      <nav className="nav"><span className="active">Resumen</span><span>Clientes (próximamente)</span><span>Proyectos</span><span>Tareas</span><span>Agenda (próximamente)</span></nav>
    </aside>
    <main className="content">
      <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:14,flexWrap:"wrap"}}>
        <div><div className="kicker">Panel administrativo</div><h1>Bienvenido, {me.nombre}</h1><p className="muted">Datos reales obtenidos de la API compartida.</p></div>
        <form method="POST" action="/api/auth/logout"><button className="btn btnSecondary">Salir</button></form>
      </header>
      <section className="grid" style={{margin:"28px 0"}}>
        <div className="card"><span className="muted">Proyectos visibles</span><div className="stats">{projects.data.length}</div></div>
        <div className="card"><span className="muted">Mis tareas</span><div className="stats">{tasks.data.length}</div></div>
        <div className="card"><span className="muted">Pendientes propias</span><div className="stats">{tasks.data.filter(t=>t.estado!=="COMPLETED").length}</div></div>
      </section>
      <section className="card" style={{marginBottom:20}}><h2>Proyectos</h2>
        <table className="table"><thead><tr><th>Proyecto</th><th>Cliente</th><th>Estado</th><th>Tareas</th></tr></thead><tbody>
        {projects.data.map(p=><tr key={p.id}><td>{p.nombre}</td><td>{p.cliente.nombre}</td><td><span className="pill">{p.estado}</span></td><td>{p.totalTareas}</td></tr>)}
        {projects.data.length===0 && <tr><td colSpan={4}>Todavía no hay proyectos visibles.</td></tr>}
        </tbody></table>
      </section>
      <section className="card"><h2>Mis tareas</h2>
        <table className="table"><thead><tr><th>Tarea</th><th>Proyecto</th><th>Estado</th><th>Avance</th></tr></thead><tbody>
        {tasks.data.map(t=><tr key={t.id}><td>{t.titulo}</td><td>{t.proyecto.nombre}</td><td><span className="pill">{t.estado}</span></td><td>{t.avancePorcentaje}%</td></tr>)}
        {tasks.data.length===0 && <tr><td colSpan={4}>No tienes tareas asignadas.</td></tr>}
        </tbody></table>
      </section>
      <p className="muted" style={{fontSize:12}}>Arranque técnico v0.1 · Las funciones de edición se implementarán en las siguientes ramas.</p>
    </main>
  </div>;
}
