import { NextResponse } from "next/server";
export async function POST(request: Request) {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const refreshToken = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith("sinertegia_refresh="))?.slice("sinertegia_refresh=".length);
  if (refreshToken && process.env.API_BASE_URL) {
    try {
      await fetch(`${process.env.API_BASE_URL}/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: decodeURIComponent(refreshToken) }),
        cache: "no-store",
      });
    } catch { /* La cookie local se elimina aunque la API no esté disponible. */ }
  }
  const response = NextResponse.redirect(new URL("/login", request.url), 303);
  response.cookies.delete("sinertegia_access");
  response.cookies.delete("sinertegia_refresh");
  return response;
}
