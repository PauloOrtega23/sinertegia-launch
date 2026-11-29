"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Deliverable } from "../../lib/api";
import { MetricCard } from "../components/metric-card";
import { UiIcon } from "../components/ui-icon";

type VersionFilter="all"|"versioned"|"empty";

export function DeliverablesDirectory({data,canCreate,createHref,initialProjectId}:{data:Deliverable[];canCreate:boolean;createHref:string;initialProjectId?:string}){
  const [query,setQuery]=useState("");
  const [projectId,setProjectId]=useState(initialProjectId??"");
  const [versionFilter,setVersionFilter]=useState<VersionFilter>("all");
  const [order,setOrder]=useState<"newest"|"oldest">("newest");
  const projects=useMemo(()=>Array.from(new Map(data.map(item=>[item.proyecto.id,item.proyecto.nombre])).entries()).sort((a,b)=>a[1].localeCompare(b[1],"es")),[data]);
  const filtered=useMemo(()=>data.filter(item=>{
    const term=query.trim().toLocaleLowerCase("es");
    const matchesText=!term||`${item.nombre} ${item.descripcion??""} ${item.proyecto.nombre} ${item.proyecto.cliente.nombre}`.toLocaleLowerCase("es").includes(term);
    const matchesProject=!projectId||item.proyecto.id===projectId;
    const matchesVersion=versionFilter==="all"||(versionFilter==="versioned"?item._count.versiones>0:item._count.versiones===0);
    return matchesText&&matchesProject&&matchesVersion;
  }).sort((a,b)=>order==="newest"?Date.parse(b.createdAt)-Date.parse(a.createdAt):Date.parse(a.createdAt)-Date.parse(b.createdAt)),[data,order,projectId,query,versionFilter]);
  const clear=()=>{setQuery("");setProjectId("");setVersionFilter("all");setOrder("newest");};
  const withVersions=data.filter(item=>item._count.versiones>0).length;
  const withoutVersions=data.length-withVersions;

  return <div className="approvedDeliverables">
    <section className="approvedMetricGrid approvedMetricGridThree" aria-label="Resumen de entregables">
      <MetricCard label="Total de entregables" value={data.length} description="Registros dentro de tu alcance" icon={<UiIcon name="folder"/>}/>
      <MetricCard label="Con versiones" value={withVersions} description="Tienen al menos un archivo versionado" icon={<UiIcon name="clock"/>} tone="violet"/>
      <MetricCard label="Sin versiones" value={withoutVersions} description="Aún no tienen archivos asociados" icon={<UiIcon name="check"/>} tone="blue"/>
    </section>
    <section className="approvedDirectorySurface">
      <div className="approvedFilterBar" aria-label="Filtros de entregables">
        <label className="approvedSearch"><UiIcon name="search" size={17}/><span className="srOnly">Buscar entregables</span><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Buscar por nombre o proyecto..."/></label>
        <label><span className="srOnly">Proyecto</span><select value={projectId} onChange={event=>setProjectId(event.target.value)}><option value="">Todos los proyectos</option>{projects.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
        <label><span className="srOnly">Estado de versionado</span><select value={versionFilter} onChange={event=>setVersionFilter(event.target.value as VersionFilter)}><option value="all">Todos los estados</option><option value="versioned">Con versiones</option><option value="empty">Sin versiones</option></select></label>
        <button className="btn btnSecondary approvedClearButton" type="button" onClick={clear}>Limpiar</button>
      </div>
      <div className="approvedSurfaceHeading"><div><span className="detailLabel">Directorio autorizado</span><h2>Listado de entregables</h2><p>{filtered.length} {filtered.length===1?"resultado":"resultados"}</p></div><label className="approvedOrder">Ordenar <select value={order} onChange={event=>setOrder(event.target.value as "newest"|"oldest")}><option value="newest">Más recientes</option><option value="oldest">Más antiguos</option></select></label></div>
      {filtered.length?<div className="premiumTableWrap"><table className="premiumTable approvedDeliverablesTable"><thead><tr><th>Entregable</th><th>Proyecto</th><th>Tarea</th><th>Versiones</th><th>Responsable</th><th>Fecha</th><th>Estado</th><th><span className="srOnly">Acciones</span></th></tr></thead><tbody>{filtered.map(item=><tr key={item.id}><td><Link className="approvedEntity" href={`/deliverables/${item.id}`}><span className="approvedFileIcon"><UiIcon name="folder" size={16}/></span><span><strong>{item.nombre}</strong><small>{item.descripcion??"Sin descripción"}</small></span></Link></td><td><strong>{item.proyecto.nombre}</strong><small className="tableSubline">{item.proyecto.cliente.nombre}</small></td><td>{item.tarea?.titulo??<span className="approvedMuted">Sin tarea</span>}</td><td className="approvedNumeric">{item._count.versiones}</td><td>{item.creadoPor.nombre}</td><td><time dateTime={item.createdAt}>{new Intl.DateTimeFormat("es-MX",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(item.createdAt))}</time></td><td><span className={`approvedStatus ${item._count.versiones?"ready":"pending"}`}>{item._count.versiones?"Versionado":"Sin versión"}</span></td><td><Link className="approvedIconAction" href={`/deliverables/${item.id}`} aria-label={`Ver ${item.nombre}`} title="Ver detalle"><UiIcon name="arrow" size={15}/></Link></td></tr>)}</tbody></table></div>:<div className="approvedEmpty"><span><UiIcon name="folder" size={26}/></span><h2>{data.length?"No hay coincidencias":"Sin entregables autorizados"}</h2><p>{data.length?"Ajusta o limpia los filtros para consultar otros registros.":canCreate?"Crea el primer entregable en uno de los proyectos que administras.":"Los entregables aparecerán cuando participes en un proyecto autorizado."}</p>{!data.length&&canCreate&&<Link className="btn" href={createHref}>Nuevo entregable</Link>}</div>}
    </section>
  </div>;
}
