import {redirect} from "next/navigation";
import {AppShell} from "../components/app-shell";
import {PageHeader} from "../components/page-header";
import {UiIcon} from "../components/ui-icon";
import {getMe,getUsers} from "../../lib/api";
import {createUser,updateUser} from "./actions";

const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(part=>part[0]?.toUpperCase()).join("")||"SL";

export default async function UsersPage({searchParams}:{searchParams:Promise<{message?:string;error?:string}>}){
  const[query,me]=await Promise.all([searchParams,getMe()]);
  if(!me.roles.includes("ADMIN"))redirect("/dashboard");
  const{data}=await getUsers();
  return <AppShell><div className="approvedUsers">
    <PageHeader eyebrow="Administración interna" title="Usuarios y permisos" description="Gestiona las cuentas internas, sus roles y la autorización adicional para crear proyectos."/>
    {query.message&&<p className="notice routeFlashFallbackV6" role="status">{query.message}</p>}
    {query.error&&<p className="notice noticeError routeFlashFallbackV6" role="alert">{query.error}</p>}
    <section className="approvedUserCreate">
      <div className="approvedUserCreateIntro"><span className="approvedSectionIcon"><UiIcon name="users" size={20}/></span><div><span className="detailLabel">Alta manual</span><h2>Nuevo usuario interno</h2><p>Define una credencial temporal y compártela mediante un canal seguro.</p></div></div>
      <form action={createUser} className="approvedUserCreateForm">
        <label>Nombre<input name="nombre" required maxLength={120} placeholder="Nombre completo"/></label>
        <label>Correo<input name="correo" type="email" required maxLength={160} placeholder="usuario@empresa.com"/></label>
        <label>Contraseña temporal<input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password"/></label>
        <label>Rol<select name="rol" defaultValue="INTEGRANTE"><option value="INTEGRANTE">Integrante</option><option value="ADMIN">Administrador</option></select></label>
        <label className="checkField approvedPermissionCheck"><input name="puedeCrearProyectos" type="checkbox"/> Puede crear proyectos</label>
        <button className="btn" type="submit"><UiIcon name="users" size={16}/> Crear usuario</button>
      </form>
    </section>
    <section className="approvedUserDirectory">
      <div className="approvedSurfaceHeading"><div><span className="detailLabel">Directorio interno</span><h2>Usuarios del equipo ({data.length})</h2><p>Los cambios de rol o estado revocan las sesiones sensibles según las reglas vigentes.</p></div></div>
      {data.length?<div className="approvedUserRows"><div className="approvedUserRowHeader" aria-hidden="true"><span>Usuario</span><span>Rol</span><span>Crear proyectos</span><span>Estado</span><span>Acción</span></div>{data.map(user=><form action={updateUser.bind(null,user.id)} className="approvedUserRow" key={user.id}>
        <div className="approvedUserIdentity"><span>{initials(user.nombre)}</span><div><label><span className="srOnly">Nombre de {user.nombre}</span><input aria-label={`Nombre de ${user.nombre}`} name="nombre" defaultValue={user.nombre} required maxLength={120}/></label><small>{user.correo}</small></div></div>
        <label><span className="approvedMobileLabel">Rol</span><select name="rol" defaultValue={user.roles[0]?.rol.codigo??"INTEGRANTE"}><option value="INTEGRANTE">Integrante</option><option value="ADMIN">Administrador</option></select></label>
        <label className="approvedBoolean"><span className="approvedMobileLabel">Crear proyectos</span><input name="puedeCrearProyectos" type="checkbox" defaultChecked={user.puedeCrearProyectos}/><span>Sí</span></label>
        <label className="approvedBoolean"><span className="approvedMobileLabel">Estado</span><input name="activo" type="checkbox" defaultChecked={user.activo}/><span>{user.activo?"Activo":"Inactivo"}</span></label>
        <button className="btn btnSecondary" type="submit">Guardar</button>
      </form>)}</div>:<div className="approvedEmpty"><span><UiIcon name="users" size={26}/></span><h2>Sin usuarios internos</h2><p>Crea la primera cuenta desde el formulario superior.</p></div>}
    </section>
  </div></AppShell>;
}
