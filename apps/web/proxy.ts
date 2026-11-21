import { NextRequest, NextResponse } from "next/server";

function tokenNeedsRefresh(token: string) {
  try {
    const segment = token.split(".")[1]?.replace(/-/g, "+").replace(/_/g, "/");
    if (!segment) return true;
    const payload = JSON.parse(atob(segment.padEnd(Math.ceil(segment.length / 4) * 4, "="))) as { exp?: number };
    return !payload.exp || payload.exp <= Math.floor(Date.now() / 1000) + 30;
  } catch { return true; }
}

export async function proxy(request: NextRequest) {
  const accessToken = request.cookies.get("sinertegia_access")?.value;
  if (accessToken && !tokenNeedsRefresh(accessToken)) return NextResponse.next();

  const refreshToken = request.cookies.get("sinertegia_refresh")?.value;
  if (!refreshToken) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete("sinertegia_access");
    response.cookies.delete("sinertegia_refresh");
    return response;
  }

  // El proxy no rota credenciales: varias solicitudes SSR simultáneas podrían
  // consumir el mismo refresh token. La página de acceso coordina una única
  // renovación entre pestañas antes de volver a la ruta solicitada.
  const login = new URL("/login", request.url);
  login.searchParams.set("resume", "1");
  login.searchParams.set("returnTo", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  const response = NextResponse.redirect(login);
  response.cookies.delete("sinertegia_access");
  return response;
}

export const config = {
  matcher: ["/dashboard/:path*", "/clients/:path*", "/projects/:path*", "/tasks/:path*", "/chat/:path*", "/productivity/:path*", "/reports/:path*", "/deliverables/:path*", "/agenda/:path*", "/meetings/:path*", "/notifications/:path*", "/users/:path*", "/requests/:path*"],
};

