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
  if (!refreshToken || !process.env.API_BASE_URL) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete("sinertegia_access");
    response.cookies.delete("sinertegia_refresh");
    return response;
  }

  try {
    const apiResponse = await fetch(`${process.env.API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
    if (!apiResponse.ok) throw new Error("refresh rejected");
    const session = await apiResponse.json() as { accessToken: string; refreshToken: string };
    // Se redirige a la misma URL para que el render de Server Components reciba
    // las cookies renovadas en una nueva solicitud.
    const response = NextResponse.redirect(request.nextUrl);
    response.cookies.set("sinertegia_access", session.accessToken, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 900,
    });
    response.cookies.set("sinertegia_refresh", session.refreshToken, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 1_209_600,
    });
    return response;
  } catch {
    const response = NextResponse.redirect(new URL("/login?expired=1", request.url));
    response.cookies.delete("sinertegia_access");
    response.cookies.delete("sinertegia_refresh");
    return response;
  }
}

export const config = {
  matcher: ["/dashboard/:path*", "/clients/:path*", "/projects/:path*", "/tasks/:path*", "/chat/:path*", "/productivity/:path*", "/reports/:path*", "/deliverables/:path*", "/agenda/:path*", "/meetings/:path*", "/notifications/:path*", "/users/:path*", "/requests/:path*"],
};

