import { cookies } from "next/headers";
import { REFRESH_COOKIE_NAME } from "../../lib/auth-session";
import { BrandMark } from "../components/brand-mark";
import { ResumeSession } from "../components/resume-session";
import { UiIcon } from "../components/ui-icon";

export default async function Login({
  searchParams,
}: {
    searchParams: Promise<{ error?: string; expired?: string; reset?: string; resume?: string; returnTo?: string }>;
}) {
  const { error, expired, reset, returnTo } = await searchParams;
  const canResume = (await cookies()).has(REFRESH_COOKIE_NAME);
  return (
    <main className="premiumLogin">
      <section className="loginStory">
        <BrandMark inverse />
        <div className="loginOrbit loginOrbitOne" />
        <div className="loginOrbit loginOrbitTwo" />
        <div className="loginNodes" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="loginCopy">
          <span className="kicker">Plataforma de operaciones</span>
          <h1>Gestiona proyectos, clientes y equipos <em>en un solo lugar.</em></h1>
          <p>
            La plataforma integral para la ejecución, colaboración y seguimiento de tus proyectos.
          </p>
          <div className="loginBenefits" aria-label="Beneficios de la plataforma">
            <span><UiIcon name="projects" size={21}/>Proyectos controlados</span>
            <span><UiIcon name="users" size={21}/>Equipos conectados</span>
            <span><UiIcon name="chart" size={21}/>Avances medibles</span>
          </div>
        </div>
        <div className="loginVisual" aria-hidden="true"><div className="loginVisualRing"/><div className="loginVisualTile tileOne"><UiIcon name="chart" size={34}/></div><div className="loginVisualTile tileTwo"><UiIcon name="projects" size={35}/></div><div className="loginVisualTile tileThree"><UiIcon name="activity" size={29}/></div><div className="loginVisualTile tileFour"><UiIcon name="tasks" size={30}/></div></div>
        <p className="loginFooter">
          Sinertegia Launch · Gestión interna segura
        </p>
      </section>
      <section className="loginFormPanel">
        <div className="login card">
          <div className="loginEyebrow">Acceso interno</div>
          <h2>Bienvenido de nuevo</h2>
          <p className="muted">
            Inicia sesión con tu cuenta interna para continuar.
          </p>
          {canResume && !error && <ResumeSession returnTo={returnTo} />}
          {error && (
            <p className="alert" role="alert">
              No fue posible iniciar sesión. Verifica tus datos.
            </p>
          )}
          {expired && (
            <p className="alert" role="alert">
              Tu sesión expiró o fue revocada. Inicia sesión nuevamente.
            </p>
          )}
          {reset && <p className="notice" role="status">Contraseña actualizada. Inicia sesión con la nueva credencial.</p>}
          <form action="/api/auth/login" method="POST" className="loginFields">
            <label className="fieldGroup">
              Correo electrónico
              <input
                className="field"
                type="email"
                name="correo"
                required
                autoComplete="username"
                placeholder="tu@empresa.com"
              />
            </label>
            <label className="fieldGroup">
              Contraseña
              <input
                className="field"
                type="password"
                name="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
              />
            </label>
            <button className="btn" type="submit">
              Entrar a la plataforma <span aria-hidden="true">→</span>
            </button>
          </form>
          <div className="loginFormFoot"><a className="loginBack" href="/forgot-password">¿Olvidaste tu contraseña?</a><span>Acceso protegido para el equipo</span></div>
        </div>
      </section>
    </main>
  );
}
