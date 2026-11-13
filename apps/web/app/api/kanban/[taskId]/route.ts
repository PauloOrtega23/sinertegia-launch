import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function PATCH(request:Request,{params}:{params:Promise<{taskId:string}>}){
  const base=process.env.API_BASE_URL;const token=(await cookies()).get("sinertegia_access")?.value;const{taskId}=await params;
  if(!base||!token)return NextResponse.json({message:"No autorizado"},{status:401});
  const body=await request.text();const response=await fetch(`${base}/tasks/${encodeURIComponent(taskId)}/kanban`,{method:"PATCH",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body,cache:"no-store"});
  const payload=await response.text();return new NextResponse(payload,{status:response.status,headers:{"Content-Type":response.headers.get("content-type")??"application/json"}});
}
