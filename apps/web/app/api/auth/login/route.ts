import { NextResponse } from "next/server";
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
  const data = await res.json() as { accessToken: string; refreshToken: string };
  const response = NextResponse.redirect(new URL("/dashboard", origin), 303);
  response.cookies.set("sinertegia_access", data.accessToken, {
    httpOnly:true, secure:process.env.NODE_ENV === "production", sameSite:"lax", path:"/", maxAge:900
  });
  response.cookies.set("sinertegia_refresh", data.refreshToken, {
    httpOnly:true, secure:process.env.NODE_ENV === "production", sameSite:"strict", path:"/", maxAge:1_209_600
  });
  return response;
}
