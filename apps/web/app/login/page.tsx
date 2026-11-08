export default async function Login({searchParams}: {searchParams: Promise<{error?: string}>}) {
  const {error} = await searchParams;
  return <main className="page"><div className="login card">
    <div className="kicker">Sinertegia Launch</div>
    <h1>Iniciar sesión</h1>
    <p className="muted">Acceso exclusivo para integrantes y administradores.</p>
    {error && <p className="alert" role="alert">No fue posible iniciar sesión. Verifica tus datos.</p>}
    <form action="/api/auth/login" method="POST">
      <label>Correo electrónico<input className="field" type="email" name="correo" required autoComplete="username"/></label>
      <label>Contraseña<input className="field" type="password" name="password" required autoComplete="current-password"/></label>
      <button className="btn" style={{width:"100%",marginTop:24}} type="submit">Entrar</button>
    </form>
  </div></main>;
}
