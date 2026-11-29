import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET(_: Request, { params }: { params: Promise<{ taskId: string; evidenceId: string }> }) {
  const base = process.env.API_BASE_URL;
  const token = (await cookies()).get("sinertegia_access")?.value;
  const { taskId, evidenceId } = await params;
  if (!base || !token) return new NextResponse("No autorizado", { status: 401 });
  const response = await fetch(`${base}/tasks/${encodeURIComponent(taskId)}/evidence/${encodeURIComponent(evidenceId)}/download`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!response.ok) return new NextResponse("No fue posible descargar la evidencia", { status: response.status });
  return new NextResponse(response.body, { headers: { "Content-Type": response.headers.get("content-type") ?? "application/octet-stream", "Content-Disposition": response.headers.get("content-disposition") ?? "attachment" } });
}
