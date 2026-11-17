"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { ChatMessage } from "../../lib/api";

type Scope={scope:"GENERAL"}|{scope:"TASK";taskId:string};
type Ack={ok:boolean;status?:number;message?:ChatMessage|string;duplicate?:boolean;conversationId?:string};

export function RealtimeChat({socketUrl,room,initialMessages,userId,title="Conversación en tiempo real"}:{socketUrl:string;room:Scope;initialMessages:ChatMessage[];userId:string;title?:string}){
  const [messages,setMessages]=useState(initialMessages);
  const [status,setStatus]=useState<"connecting"|"online"|"offline"|"denied">("connecting");
  const [error,setError]=useState("");
  const [sending,setSending]=useState(false);
  const socketRef=useRef<Socket|null>(null);const retryRef=useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(()=>{let disposed=false;
    const connect=async()=>{if(disposed)return;setStatus("connecting");try{const tokenResponse=await fetch("/api/chat/socket-token",{method:"POST"});if(!tokenResponse.ok)throw new Error("No fue posible autenticar el canal");const{token}=await tokenResponse.json()as{token:string};if(disposed)return;const socket=io(`${socketUrl}/chat`,{auth:{token},transports:["websocket","polling"],reconnection:false});socketRef.current=socket;
      socket.on("connect",()=>socket.emit("chat:join",room,(ack:Ack)=>{if(!ack.ok){setStatus("denied");setError("No tienes acceso a esta conversación.");socket.disconnect();return;}setStatus("online");setError("");}));
      socket.on("chat:message",(item:ChatMessage)=>{setMessages(current=>current.some(message=>message.id===item.id)?current:[...current,item]);socket.emit("chat:read",room);});
      socket.on("connect_error",()=>{setStatus("offline");if(!disposed)retryRef.current=setTimeout(connect,1800);});
      socket.on("disconnect",reason=>{if(disposed||reason==="io client disconnect")return;setStatus("offline");retryRef.current=setTimeout(connect,1800);});
    }catch(reason){setStatus("offline");setError(reason instanceof Error?reason.message:"Canal no disponible");if(!disposed)retryRef.current=setTimeout(connect,2500);}};
    void connect();return()=>{disposed=true;if(retryRef.current)clearTimeout(retryRef.current);socketRef.current?.disconnect();};
  },[room.scope,room.scope==="TASK"?room.taskId:"",socketUrl]);
  async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();const formElement=event.currentTarget;const form=new FormData(formElement);const contenido=String(form.get("contenido")??"").trim();const socket=socketRef.current;if(!contenido||!socket||status!=="online")return;setSending(true);setError("");socket.emit("chat:message",{...room,clientMessageId:crypto.randomUUID(),contenido},(ack:Ack)=>{setSending(false);if(!ack.ok){setError(typeof ack.message==="string"?ack.message:"No se pudo enviar el mensaje.");return;}formElement.reset();if(ack.message&&typeof ack.message!=="string"){const item=ack.message;setMessages(current=>current.some(message=>message.id===item.id)?current:[...current,item]);}});}
  return <section className="chatSurface"><header><div><strong>{title}</strong><span className={`socketState ${status}`}>{status==="online"?"Conectado":status==="connecting"?"Conectando…":status==="denied"?"Acceso denegado":"Reconectando…"}</span></div></header>{error&&<p className="notice noticeError" role="alert">{error}</p>}<div className="messageStream" aria-live="polite">{messages.length?messages.map(item=><article className={item.autor.id===userId?"own":""} key={item.id}><div><strong>{item.autor.nombre}</strong><time>{new Intl.DateTimeFormat("es-MX",{dateStyle:"short",timeStyle:"short"}).format(new Date(item.createdAt))}</time></div><p>{item.contenido}</p></article>):<div className="workspaceEmpty"><h2>Inicia la conversación</h2><p>Los mensajes se confirman únicamente después de persistirse.</p></div>}</div><form onSubmit={submit} className="chatComposer"><label><span className="srOnly">Mensaje</span><textarea name="contenido" required maxLength={5000} rows={3} placeholder="Escribe un mensaje…" disabled={status!=="online"||sending}/></label><button className="btn" type="submit" disabled={status!=="online"||sending}>{sending?"Enviando…":"Enviar"}</button></form></section>;
}
