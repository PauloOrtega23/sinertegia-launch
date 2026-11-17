import { NextResponse } from "next/server";
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  accessCookieOptions,
  isInternalAuthTokens,
  refreshCookieOptions,
} from "../../../../lib/auth-session";
export async function POST(request: Request) {
  const fd = await request.formData();
  const correo = String(fd.get("correo") ?? "");
  const password = String(fd.get("password") ?? "");
  const origin = new URL(request.url).origin;
  let res: Response;
  try {
    res = await fetch(`${process.env.API_BASE_URL}/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correo, password }), cache: "no-store"
    });
  } catch { return NextResponse.redirect(new URL("/login?error=1", origin), 303); }
  if (!res.ok) return NextResponse.redirect(new URL("/login?error=1", origin), 303);
  const data: unknown = await res.json();
  if (!isInternalAuthTokens(data)) return NextResponse.redirect(new URL("/login?error=1", origin), 303);
  const response = NextResponse.redirect(new URL("/dashboard", origin), 303);
  const production = process.env.NODE_ENV === "production";
  response.cookies.set(ACCESS_COOKIE_NAME, data.accessToken, accessCookieOptions(production));
  response.cookies.set(REFRESH_COOKIE_NAME, data.refreshToken, refreshCookieOptions(production));
  return response;
}
