import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(){const base=process.env.API_BASE_URL;const access=(await cookies()).get("sinertegia_access")?.value;if(!base||!access)return NextResponse.json({message:"No autorizado"},{status:401});const response=await fetch(`${base}/chat/socket-token`,{method:"POST",headers:{Authorization:`Bearer ${access}`},cache:"no-store"});const body=await response.text();return new NextResponse(body,{status:response.status,headers:{"Content-Type":response.headers.get("content-type")??"application/json"}});}
