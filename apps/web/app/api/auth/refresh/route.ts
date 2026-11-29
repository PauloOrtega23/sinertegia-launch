import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  accessCookieOptions,
  isInternalAuthTokens,
  refreshCookieOptions,
} from "../../../../lib/auth-session";

export async function POST() {
  const apiBaseUrl = process.env.API_BASE_URL;
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

  if (!apiBaseUrl || !refreshToken) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${apiBaseUrl}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  if (!upstream.ok) {
    const status = upstream.status === 400 || upstream.status === 401 ? 401 : 502;
    const response = NextResponse.json({ ok: false }, { status });
    if (status === 401) {
      response.cookies.delete(ACCESS_COOKIE_NAME);
      response.cookies.delete(REFRESH_COOKIE_NAME);
    }
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  const data: unknown = await upstream.json();
  if (!isInternalAuthTokens(data)) {
    return NextResponse.json({ ok: false }, { status: 502 });
  }

  const response = NextResponse.json({ ok: true });
  const production = process.env.NODE_ENV === "production";
  response.cookies.set(ACCESS_COOKIE_NAME, data.accessToken, accessCookieOptions(production));
  response.cookies.set(REFRESH_COOKIE_NAME, data.refreshToken, refreshCookieOptions(production));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
