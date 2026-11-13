import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const base = process.env.API_BASE_URL;
  const token = (await cookies()).get("sinertegia_access")?.value;
  if (!base || !token) return NextResponse.json({ message: "No autorizado" }, { status: 401 });
  const query = new URL(request.url).search;
  try {
    const response = await fetch(`${base}/dashboard/feed${query}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
    });
    const body = await response.text();
    return new NextResponse(body, { status: response.status, headers: { "Content-Type": response.headers.get("content-type") ?? "application/json" } });
  } catch {
    return NextResponse.json({ message: "No se pudo conectar con la API" }, { status: 502 });
  }
}
