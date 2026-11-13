export type WorkTask={estado:string;prioridad:string;fechaLimite:string|null};
export type Urgency="OVERDUE"|"TODAY"|"SOON"|null;
const closed=new Set(["COMPLETED","CANCELLED"]);
// El negocio opera en horario de Guadalajara, no en la zona horaria del servidor.
const dayValue=(date:Date)=>{
  const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
  const value=(key:string)=>Number(parts.find(part=>part.type===key)?.value??0);
  return Date.UTC(value("year"),value("month")-1,value("day"));
};
export function taskUrgency(task:WorkTask, now:Date):Urgency{
  if(closed.has(task.estado)||!task.fechaLimite)return null;
  const due=task.fechaLimite.slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(due))return null;
  const ms=Date.parse(due+"T00:00:00Z");
  if(!Number.isFinite(ms))return null;
  const days=Math.floor((ms-dayValue(now))/86_400_000);
  return days<0?"OVERDUE":days===0?"TODAY":days<=7?"SOON":null;
}
export function taskUrgencyLabel(task:WorkTask,now:Date):string{
  const urgency=taskUrgency(task,now);
  if(urgency==="OVERDUE")return "Vencida";
  if(urgency==="TODAY")return "Vence hoy";
  if(urgency==="SOON")return "Próximamente";
  return task.fechaLimite?new Intl.DateTimeFormat("es-MX",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(task.fechaLimite)):"Sin fecha límite";
}
export function workSort<T extends WorkTask>(a:T,b:T,now:Date):number{
  const ranks:Record<string,number>={OVERDUE:0,TODAY:1,SOON:2};
  const rank=(task:T)=>ranks[taskUrgency(task,now)??""]??3;
  const priority:Record<string,number>={URGENT:0,HIGH:1,MEDIUM:2,LOW:3};
  return rank(a)-rank(b)||(priority[a.prioridad]??4)-(priority[b.prioridad]??4)||(a.fechaLimite?Date.parse(a.fechaLimite):Infinity)-(b.fechaLimite?Date.parse(b.fechaLimite):Infinity);
}
