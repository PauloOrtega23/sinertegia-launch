/**
 * Sinertegia Launch — escenario QA local, sin borrados.
 * Compatibilidad inicial: esquema Prisma de la entrega integral 2026-11-07.
 * IMPORTANTE: este archivo no reemplaza prisma/seed.ts.
 * Ejecutar exclusivamente en localhost:5433/sinertegia, después de un respaldo.
 */
import "dotenv/config";
import * as argon2 from "argon2";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const tag = "[QA-SINERTEGIA]";
const urlText = process.env.DATABASE_URL;
const password = process.env.SEED_QA_PASSWORD;

function assertSafeTarget(): string {
  if (!urlText) throw new Error("DATABASE_URL no definida");
  let u: URL;
  try { u = new URL(urlText); } catch { throw new Error("DATABASE_URL no es válida"); }
  const database = decodeURIComponent(u.pathname.replace(/^\//, ""));
  if (
    !["postgresql:", "postgres:"].includes(u.protocol) ||
    !["localhost", "127.0.0.1"].includes(u.hostname) ||
    u.port !== "5433" ||
    database !== "sinertegia" ||
    process.env.NODE_ENV === "production"
  ) throw new Error("Protección QA: solo se permite PostgreSQL local en localhost:5433/sinertegia, fuera de producción");
  if (process.env.SEED_QA_CONFIRM !== "CARGAR_ESCENARIO_QA")
    throw new Error("Confirma la carga con SEED_QA_CONFIRM=CARGAR_ESCENARIO_QA");
  if (!password || password.length < 12 || password.length > 128)
    throw new Error("Configura SEED_QA_PASSWORD con entre 12 y 128 caracteres para las cuentas ficticias");
  return database;
}

function uuid(kind: string, key: string): string {
  const b = createHash("sha256").update(`SinertegiaLaunch:QA:v1:${kind}:${key}`).digest().subarray(0, 16);
  b[6] = (b[6] & 0x0f) | 0x50;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.toString("hex");
  return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
}
const date = (days: number) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+days));
};
const at = (days: number, hour = 16) => new Date(date(days).getTime() + hour*3600_000);

async function main() {
  assertSafeTarget();
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlText! }) });
  const storageDir = resolve(process.env.CLIENT_STORAGE_LOCAL_PATH ?? join(process.cwd(), ".data", "client-files"));
  const summary: Record<string,number> = {};
  const count = (key:string) => { summary[key] = (summary[key]??0) + 1; };
  const id = (kind:string, key:string) => uuid(kind,key);
  try {
    // El script usa IDs deterministas y upsert sin cambios en registros existentes.
    // Nunca elimina ni trunca datos. Los nombres/correos QA permiten distinguir todo.
    const adminRole = await prisma.rol.upsert({where:{codigo:"ADMIN"},update:{},create:{codigo:"ADMIN",nombre:"Administrador"}});
    const memberRole = await prisma.rol.upsert({where:{codigo:"INTEGRANTE"},update:{},create:{codigo:"INTEGRANTE",nombre:"Integrante"}});
    const people = [
      { key:"admin", name:"QA · Administración", email:"admin.qa@sinertegia.test", admin:true, canCreate:true },
      { key:"coord", name:"QA · Coordinación", email:"coordinacion.qa@sinertegia.test", admin:false, canCreate:true },
      { key:"design", name:"QA · Diseño", email:"diseno.qa@sinertegia.test", admin:false, canCreate:false },
      { key:"content", name:"QA · Contenido", email:"contenido.qa@sinertegia.test", admin:false, canCreate:false },
      { key:"viewer", name:"QA · Integrante sin proyectos", email:"sinproyectos.qa@sinertegia.test", admin:false, canCreate:false },
    ] as const;
    const users: Record<string,string> = {};
    const sharedHash = await argon2.hash(password!);
    for(const person of people){
      const user = await prisma.usuario.upsert({
        where:{correo:person.email},
        update:{passwordHash:sharedHash,activo:true,puedeCrearProyectos:person.canCreate},
        create:{id:id("user",person.key),nombre:person.name,correo:person.email,passwordHash:sharedHash,activo:true,puedeCrearProyectos:person.canCreate}
      });
      users[person.key] = user.id;
      const roleId = person.admin?adminRole.id:memberRole.id;
      await prisma.usuarioRol.upsert({where:{usuarioId_rolId:{usuarioId:user.id,rolId:roleId}},update:{},create:{usuarioId:user.id,rolId:roleId}});
      count("usuarios");
    }

    const companies = [
      {key:"bruma",name:"QA · Café Bruma",email:"contacto.bruma@example.test"},
      {key:"luma",name:"QA · Luma Estudio",email:"contacto.luma@example.test"},
      {key:"novafit",name:"QA · NovaFit",email:"contacto.novafit@example.test"},
      {key:"sierra",name:"QA · Mercado Sierra",email:"contacto.sierra@example.test"},
      {key:"delta",name:"QA · Editorial Delta",email:"contacto.delta@example.test"},
    ] as const;
    const clients: Record<string,string> = {};
    const clientAccounts: Record<string,string> = {};
    for(const company of companies){
      const client = await prisma.cliente.upsert({where:{id:id("client",company.key)},update:{},create:{id:id("client",company.key),nombre:company.name,correoContacto:company.email,telefono:"3310000000",activo:company.key!=="delta"}});
      clients[company.key]=client.id;
      count("empresas");
      const contact = await prisma.contactoCliente.upsert({where:{id:id("contact",company.key)},update:{},create:{id:id("contact",company.key),clienteId:client.id,nombre:`QA · Contacto ${company.name.slice(5)}`,correo:`cliente.${company.key}@sinertegia.test`,cargo:"Representante",activo:company.key!=="delta"}});
      count("contactos");
      await prisma.observacionCliente.upsert({where:{id:id("observation",company.key)},update:{},create:{id:id("observation",company.key),clienteId:client.id,autorId:users.admin,contenido:`${tag} Empresa ficticia para pruebas de filtros, historiales y permisos. No corresponde a un cliente real.`}});
      if (["bruma","novafit"].includes(company.key)){
        const account = await prisma.cuentaCliente.upsert({where:{contactoId:contact.id},update:{passwordHash:sharedHash,activo:true},create:{id:id("account",company.key),clienteId:client.id,contactoId:contact.id,passwordHash:sharedHash,activo:true}});
        clientAccounts[company.key]=account.id;
        count("cuentasCliente");
      }
    }

    // Invitaciones de muestra no utilizables: una vencida y otra revocada.
    // Para probar activación real, generar una nueva desde la web y observar su token de un solo uso.
    for(const invitation of [
      {key:"expired",company:"luma",expiry:-2,revoked:false},
      {key:"revoked",company:"sierra",expiry:2,revoked:true},
    ] as const){
      const tokenHash=createHash("sha256").update(`qa-invitation-disabled:${invitation.key}`).digest("hex");
      const contactId=id("contact",invitation.company);
      await prisma.invitacionCliente.upsert({where:{id:id("invitation",invitation.key)},update:{},create:{
        id:id("invitation",invitation.key),clienteId:clients[invitation.company],contactoId:contactId,
        creadoPorId:users.admin,tokenHash,codigoHash:await argon2.hash(`disabled-${invitation.key}`),
        expiresAt:at(invitation.expiry),revokedAt:invitation.revoked?at(-1):null,
      }});
      count("invitacionesInactivas");
    }

    const projects = [
      {key:"cafe-rebrand",client:"bruma",name:"QA · Rebranding Café Bruma",owner:"coord",members:["coord","design","content"],state:"ACTIVE",start:-32,end:32},
      {key:"app-novafit",client:"novafit",name:"QA · Campaña NovaFit",owner:"coord",members:["coord","content"],state:"ACTIVE",start:-18,end:24},
      {key:"luma-site",client:"luma",name:"QA · Sitio web Luma",owner:"design",members:["design","coord"],state:"PLANNED",start:2,end:55},
      {key:"sierra-launch",client:"sierra",name:"QA · Lanzamiento Mercado Sierra",owner:"content",members:["content","design"],state:"ON_HOLD",start:-24,end:48},
      {key:"delta-editorial",client:"delta",name:"QA · Campaña Editorial Delta",owner:"coord",members:["coord","design"],state:"COMPLETED",start:-100,end:-9},
      {key:"bruma-social",client:"bruma",name:"QA · Redes Sociales Bruma",owner:"content",members:["content","coord"],state:"ACTIVE",start:-7,end:72},
      {key:"luma-archive",client:"luma",name:"QA · Proyecto histórico archivado",owner:"coord",members:["coord"],state:"CANCELLED",start:-120,end:-60},
    ] as const;
    const projectIds: Record<string,string> = {};
    for (const p of projects) {
      const pid=id("project",p.key);
      const project = await prisma.proyecto.upsert({where:{id:pid},update:{},create:{id:pid,clienteId:clients[p.client],creadoPorId:users.admin,nombre:p.name,descripcion:`${tag} Escenario ficticio: ${p.name}.`,estado:p.state,fechaInicio:date(p.start),fechaFinEstimada:date(p.end),archivedAt:p.key==="luma-archive"?at(-59):null}});
      projectIds[p.key]=project.id;
      for(const member of ["admin",...p.members]){
        await prisma.proyectoMiembro.upsert({where:{proyectoId_usuarioId:{proyectoId:pid,usuarioId:users[member]}},update:{},create:{proyectoId:pid,usuarioId:users[member],activo:true}});
      }
      if (!project.responsableId) await prisma.proyecto.update({where:{id:pid},data:{responsableId:users[p.owner]}});
      count("proyectos");
    }

    // Siete estados, varias prioridades, fechas vencidas y futuras, múltiples proyectos.
    const taskDefs = [
      {key:"brief",project:"cafe-rebrand",title:"QA · Revisar brief de identidad",owner:"coord",state:"COMPLETED",priority:"MEDIUM",due:-10,order:1},
      {key:"moodboard",project:"cafe-rebrand",title:"QA · Moodboard y línea visual",owner:"design",state:"IN_REVIEW",priority:"HIGH",due:3,order:1},
      {key:"logos",project:"cafe-rebrand",title:"QA · Presentar propuestas de logotipo",owner:"design",state:"IN_PROGRESS",priority:"HIGH",due:7,order:1},
      {key:"brandbook",project:"cafe-rebrand",title:"QA · Manual de marca",owner:"coord",state:"PENDING",priority:"LOW",due:20,order:1},
      {key:"copy",project:"cafe-rebrand",title:"QA · Redactar mensajes de campaña",owner:"content",state:"PAUSED",priority:"MEDIUM",due:14,order:1},
      {key:"landing",project:"app-novafit",title:"QA · Diseñar landing de campaña",owner:"coord",state:"IN_PROGRESS",priority:"URGENT",due:-2,order:2},
      {key:"assets",project:"app-novafit",title:"QA · Preparar piezas publicitarias",owner:"content",state:"ASSIGNED",priority:"HIGH",due:6,order:1},
      {key:"qa-ads",project:"app-novafit",title:"QA · Revisar anuncios",owner:null,state:"PENDING",priority:"LOW",due:15,order:1},
      {key:"cancelled",project:"app-novafit",title:"QA · Anuncio descartado",owner:"content",state:"CANCELLED",priority:"LOW",due:-4,order:1},
      {key:"wireframes",project:"luma-site",title:"QA · Wireframes del sitio",owner:"design",state:"ASSIGNED",priority:"MEDIUM",due:17,order:2},
      {key:"client-copy",project:"luma-site",title:"QA · Recopilar contenido del cliente",owner:"coord",state:"PENDING",priority:"MEDIUM",due:13,order:1},
      {key:"sierra-plan",project:"sierra-launch",title:"QA · Plan de lanzamiento",owner:"content",state:"PAUSED",priority:"HIGH",due:12,order:3},
      {key:"delta-cover",project:"delta-editorial",title:"QA · Diseño de portada final",owner:"design",state:"COMPLETED",priority:"MEDIUM",due:-17,order:1},
      {key:"delta-press",project:"delta-editorial",title:"QA · Publicación en redes",owner:"coord",state:"COMPLETED",priority:"HIGH",due:-12,order:2},
      {key:"bruma-calendar",project:"bruma-social",title:"QA · Calendario editorial",owner:"content",state:"IN_PROGRESS",priority:"MEDIUM",due:5,order:1},
      {key:"bruma-post",project:"bruma-social",title:"QA · Diseñar carrusel de lanzamiento",owner:"coord",state:"ASSIGNED",priority:"MEDIUM",due:11,order:2},
      {key:"sub-one",project:"cafe-rebrand",title:"QA · Preparar referencias",owner:"design",state:"COMPLETED",priority:"LOW",due:-1,order:1,parent:"logos"},
      {key:"sub-two",project:"cafe-rebrand",title:"QA · Ajustar propuesta seleccionada",owner:"design",state:"IN_PROGRESS",priority:"HIGH",due:6,order:2,parent:"logos"},
    ] as const;
    const tasks: Record<string,string> = {};
    for(const t of taskDefs){
      const tid=id("task",t.key);
      const completed=t.state==="COMPLETED";
      // El responsable puede estar vacío; no asignamos colaboradores al mismo responsable.
      await prisma.tarea.upsert({where:{id:tid},update:{},create:{id:tid,proyectoId:projectIds[t.project],creadoPorId:users.admin,responsableId:t.owner?users[t.owner]:null,parentId:"parent" in t && typeof t.parent === "string" ? id("task",t.parent) : null,titulo:t.title,descripcion:`${tag} Tarea ficticia para probar detalle, Kanban, calendario y permisos.`,estado:t.state,prioridad:t.priority,fechaInicio:date(Math.min(-7,t.due-5)),fechaFinEstimada:date(t.due),fechaLimite:date(t.due),ordenKanban:t.order,avancePorcentaje:completed?100:t.state==="IN_PROGRESS"?40:0,completedAt:completed?at(-Math.max(1,-t.due),16):null}});
      tasks[t.key]=tid;
      count("tareas");
    }
    // Colaboradores y dependencias dirigidas, sin ciclos.
    for(const [key,collab] of [["logos","coord"],["landing","content"],["bruma-calendar","coord"],["moodboard","content"]] as const){
      const t=taskDefs.find(x=>x.key===key)!;
      await prisma.tareaColaborador.upsert({where:{tareaId_usuarioId:{tareaId:tasks[key],usuarioId:users[collab]}},update:{},create:{tareaId:tasks[key],proyectoId:projectIds[t.project],usuarioId:users[collab]}});
    }
    for(const [task,predecessor,project] of [["logos","moodboard","cafe-rebrand"],["brandbook","logos","cafe-rebrand"],["qa-ads","assets","app-novafit"]] as const){
      await prisma.tareaDependencia.upsert({where:{tareaId_dependeDeId:{tareaId:tasks[task],dependeDeId:tasks[predecessor]}},update:{},create:{tareaId:tasks[task],dependeDeId:tasks[predecessor],proyectoId:projectIds[project]}});
    }
    for(const [key,title,member,done] of [
      ["logos","Validar proporciones del isotipo","design",false],
      ["logos","Enviar versión al responsable","coord",true],
      ["landing","Comprobar enlaces y formularios","coord",false],
      ["bruma-calendar","Revisar fechas de publicación","content",true],
    ] as const){
      const t=taskDefs.find(x=>x.key===key)!;
      await prisma.checklistTarea.upsert({where:{id:id("check",`${key}:${title}`)},update:{},create:{id:id("check",`${key}:${title}`),tareaId:tasks[key],proyectoId:projectIds[t.project],propietarioId:users[member],contenido:`${tag} ${title}`,completado:done,completedAt:done?at(-1):null}});
    }
    for(const [key,text,actor] of [["logos","Se adjuntarán alternativas después de revisar la propuesta.","coord"],["landing","Revisar la versión móvil antes de aprobar.","content"]] as const){
      await prisma.comentario.upsert({where:{id:id("comment",key)},update:{},create:{id:id("comment",key),tareaId:tasks[key],autorId:users[actor],contenido:`${tag} ${text}`}});
    }
    for(const key of ["brief","delta-cover","delta-press"] as const){
      const t=taskDefs.find(x=>x.key===key)!;
      for(const [user,role] of [[t.owner!,"RESPONSABLE"]] as const){
        await prisma.contribucionProductividad.upsert({where:{tareaId_usuarioId:{tareaId:tasks[key],usuarioId:users[user]}},update:{},create:{id:id("productivity",`${key}:${user}`),tareaId:tasks[key],proyectoId:projectIds[t.project],usuarioId:users[user],rol:role,completedAt:at(-4)}});
      }
    }

    const requests=[
      {key:"r1",project:"cafe-rebrand",account:"bruma",title:"QA · Ajustar tonos de campaña",state:"PENDING",assignee:null},
      {key:"r2",project:"cafe-rebrand",account:"bruma",title:"QA · Revisar eslogan",state:"IN_PROGRESS",assignee:"coord"},
      {key:"r3",project:"app-novafit",account:"novafit",title:"QA · Solicitud de material para lanzamiento",state:"ATTENDED",assignee:"coord"},
      {key:"r4",project:"app-novafit",account:"novafit",title:"QA · Cambio de fecha publicitaria",state:"CANCELLED",assignee:"coord"},
    ] as const;
    for(const r of requests){
      const reqId=id("request",r.key);
      await prisma.solicitud.upsert({where:{id:reqId},update:{},create:{id:reqId,proyectoId:projectIds[r.project],cuentaClienteId:clientAccounts[r.account],asignadoAId:r.assignee?users[r.assignee]:null,titulo:r.title,descripcion:`${tag} Petición ficticia del cliente para probar estados y seguimiento.`,estado:r.state,resolvedAt:r.state==="ATTENDED"?at(-2):null}});
      await prisma.solicitudComentario.upsert({where:{id:id("reqcomment",r.key)},update:{},create:{id:id("reqcomment",r.key),solicitudId:reqId,autorCuentaId:clientAccounts[r.account],contenido:`${tag} ¿Podemos revisar esta petición?`}});
      count("solicitudes");
    }

    // Reuniones con propuesta, confirmación, contrapropuesta y rechazo.
    const meetingDefs=[
      {key:"m1",project:"cafe-rebrand",account:"bruma",state:"PROPOSED",day:4},
      {key:"m2",project:"cafe-rebrand",account:"bruma",state:"COUNTERPROPOSED",day:8},
      {key:"m3",project:"app-novafit",account:"novafit",state:"CONFIRMED",day:11},
      {key:"m4",project:"app-novafit",account:"novafit",state:"REJECTED",day:-2},
    ] as const;
    for(const m of meetingDefs){
      await prisma.reunion.upsert({where:{id:id("meeting",m.key)},update:{},create:{id:id("meeting",m.key),proyectoId:projectIds[m.project],propuestaPorId:clientAccounts[m.account],titulo:`${tag} Reunión de seguimiento ${m.key}`,descripcion:"Escenario ficticio. No enviar enlaces reales.",inicioPropuesto:at(m.day,17),finPropuesto:at(m.day,18),estado:m.state,inicioAlternativo:m.state==="COUNTERPROPOSED"?at(m.day+1,17):null,finAlternativo:m.state==="COUNTERPROPOSED"?at(m.day+1,18):null,respondidaPorId:m.state!=="PROPOSED"?users.coord:null,respondidaEn:m.state!=="PROPOSED"?at(-1):null,aceptadaPorId:m.state==="CONFIRMED"?clientAccounts[m.account]:null,confirmadaEn:m.state==="CONFIRMED"?at(-1):null,motivoRechazo:m.state==="REJECTED"?"Fecha no disponible (QA)":null}});
      count("reuniones");
    }

    // Archivos físicos que pueden descargarse de verdad desde la API.
    await mkdir(storageDir,{recursive:true});
    async function seedFile(key:string, bucket:string, title:string, contents:string, uploader:string) {
      const content=Buffer.from(`${tag}\n${contents}\n`,"utf8");
      const storageKey=id("storage",key);
      const destination=join(storageDir,storageKey);
      try{await writeFile(destination,content,{flag:"wx"});}catch(e){if((e as NodeJS.ErrnoException).code!=="EEXIST")throw e;}
      const file=await prisma.archivo.upsert({where:{id:id("file",key)},update:{},create:{id:id("file",key),uploadedById:users[uploader],bucket,storageKey,nombreOriginal:title,mimeType:"text/plain",tamanoBytes:BigInt(content.length),estado:"READY"}});
      return file.id;
    }
    const clientFile=await seedFile("bruma-client","client-local","QA-acuerdo-cliente.txt","Documento ficticio de cliente para comprobar descargas privadas.","admin");
    await prisma.archivoCliente.upsert({where:{clienteId_archivoId:{clienteId:clients.bruma,archivoId:clientFile}},update:{},create:{clienteId:clients.bruma,archivoId:clientFile,descripcion:`${tag} Adjunto privado de ejemplo`}});
    const evidenceFile=await seedFile("logos-evidence","task-evidence-local","QA-evidencia-logotipo.txt","Evidencia ficticia asociada a una tarea.","design");
    await prisma.evidencia.upsert({where:{id:id("evidence","logos")},update:{},create:{id:id("evidence","logos"),tareaId:tasks.logos,archivoId:evidenceFile,autorId:users.design,descripcion:`${tag} Evidencia de ejemplo`}});
    count("archivosPrivados");count("archivosPrivados");

    const deliverables=[
      {key:"d1",project:"cafe-rebrand",task:"logos",name:"QA · Propuesta de identidad",visible:true,state:"SUBMITTED",feedback:null},
      {key:"d2",project:"app-novafit",task:"landing",name:"QA · Propuesta landing",visible:true,state:"CHANGES_REQUESTED",feedback:"CHANGES_REQUESTED"},
      {key:"d3",project:"cafe-rebrand",task:"brief",name:"QA · Brief validado",visible:true,state:"APPROVED",feedback:"APPROVE"},
      {key:"d4",project:"luma-site",task:"wireframes",name:"QA · Boceto interno",visible:false,state:"SUBMITTED",feedback:null},
    ] as const;
    for(const d of deliverables){
      const eid=id("deliverable",d.key);
      await prisma.entregable.upsert({where:{id:eid},update:{},create:{id:eid,proyectoId:projectIds[d.project],tareaId:tasks[d.task],creadoPorId:users.admin,nombre:d.name,descripcion:`${tag} Documento de ejemplo para probar el ciclo de revisión.`}});
      const fileId=await seedFile(`deliverable-${d.key}`,"deliverable-local",`QA-entregable-${d.key}.txt`,`${d.name} — Versión 1. Contenido ficticio.`,"admin");
      const vid=id("version",d.key);
      await prisma.entregableVersion.upsert({where:{id:vid},update:{},create:{id:vid,entregableId:eid,numeroVersion:1,archivoId:fileId,enviadoPorId:users.admin,estadoRevision:d.state,visibleCliente:d.visible,revisadoPorId:d.state==="APPROVED"?users.admin:null,reviewedAt:d.state==="APPROVED"?at(-1):null}});
      if(d.feedback){
        const account=d.key==="d2"?clientAccounts.novafit:clientAccounts.bruma;
        await prisma.respuestaEntregable.upsert({where:{id:id("feedback",d.key)},update:{},create:{id:id("feedback",d.key),versionId:vid,cuentaClienteId:account,decision:d.feedback,comentario:`${tag} Respuesta de prueba desde cuenta cliente`}});
      }
      count("entregables");
    }

    const eventId=id("event","cafe-checkin");
    await prisma.evento.upsert({where:{id:eventId},update:{},create:{id:eventId,proyectoId:projectIds["cafe-rebrand"],organizadorId:users.coord,tipo:"FOLLOW_UP",titulo:"QA · Revisión semanal de campaña",iniciaEn:at(2,18),terminaEn:at(2,19),descripcion:`${tag} Evento interno del calendario.`}});
    await prisma.eventoAsistente.upsert({where:{eventoId_usuarioId:{eventoId:eventId,usuarioId:users.design}},update:{},create:{eventoId:eventId,usuarioId:users.design}});
    count("eventos");

    const general=await prisma.conversacionChat.upsert({where:{clave:"GENERAL"},update:{},create:{id:id("conversation","GENERAL"),clave:"GENERAL",tipo:"GENERAL"}});
    for(const [key,author,message,conv] of [
      ["g1","admin","Bienvenidos al entorno de demostración QA.",general.id],
      ["g2","coord","Revisaré las tareas pendientes de la semana.",general.id],
    ] as const){
      await prisma.mensajeChat.upsert({where:{id:id("message",key)},update:{},create:{id:id("message",key),conversacionId:conv,autorId:users[author],contenido:`${tag} ${message}`}});
      count("mensajesChat");
    }
    const taskChat=await prisma.conversacionChat.upsert({where:{clave:`TASK:${tasks.logos}`},update:{},create:{id:id("conversation","logos"),clave:`TASK:${tasks.logos}`,tipo:"TASK",tareaId:tasks.logos}});
    await prisma.mensajeChat.upsert({where:{id:id("message","t1")},update:{},create:{id:id("message","t1"),conversacionId:taskChat.id,autorId:users.design,contenido:`${tag} Avancé con las propuestas de logotipo.`}});
    count("mensajesChat");

    for(const [key,recipient,read,project] of [
      ["n1","admin",false,"cafe-rebrand"],
      ["n2","coord",false,"app-novafit"],
      ["n3","design",true,"cafe-rebrand"],
      ["n4","content",false,"bruma-social"],
    ] as const){
      await prisma.notificacion.upsert({where:{id:id("notification",key)},update:{},create:{id:id("notification",key),destinatarioId:users[recipient],actorId:users.admin,tipo:"QA",titulo:"QA · Notificación de prueba",mensaje:`${tag} Revisa las tareas y proyectos asignados.`,proyectoId:projectIds[project],leidaEn:read?at(-1):null}});
      count("notificaciones");
    }

    console.log("\nESCENARIO QA CARGADO SIN BORRAR DATOS.\n");
    console.log("Destino: PostgreSQL localhost:5433/sinertegia");
    console.log("Carpeta de archivos privados:",storageDir);
    console.table(summary);
    console.log("Correos de personal ficticio:",people.map(p=>p.email).join(", "));
    console.log("Cuentas cliente de prueba: cliente.bruma@sinertegia.test y cliente.novafit@sinertegia.test");
    console.log("Contraseña: la definida en SEED_QA_PASSWORD (no se imprime).");
    console.log("Identifica los registros con el prefijo QA. Ejecutar otra vez no duplica registros.");
    console.log("Nota: solicitudes internas e inventario no están implementados en este esquema; ningún seed puede sustituirlos.");
  } finally {
    await prisma.$disconnect();
  }
}
main().catch(error=>{
  // Evitar impresión accidental de la URL de conexión con credenciales.
  console.error("Seed QA detenido:",error instanceof Error?error.message:String(error));
  process.exitCode=1;
});
