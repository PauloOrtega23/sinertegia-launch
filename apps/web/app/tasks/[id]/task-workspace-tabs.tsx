"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type TaskWorkspacePanel={id:string;label:string;count?:number;content:ReactNode};

export function TaskWorkspaceTabs({panels}:{panels:TaskWorkspacePanel[]}){
  const [active,setActive]=useState(panels[0]?.id??"");
  const tabsRef=useRef<Array<HTMLButtonElement|null>>([]);
  const onKeyDown=(event:KeyboardEvent<HTMLButtonElement>,index:number)=>{
    let next=index;
    if(event.key==="ArrowRight")next=(index+1)%panels.length;
    else if(event.key==="ArrowLeft")next=(index-1+panels.length)%panels.length;
    else if(event.key==="Home")next=0;
    else if(event.key==="End")next=panels.length-1;
    else return;
    event.preventDefault();
    setActive(panels[next].id);
    tabsRef.current[next]?.focus();
  };
  return <section className="approvedTaskWorkSurface">
    <div className="approvedTaskTabs" role="tablist" aria-label="Trabajo de la tarea">{panels.map((panel,index)=><button ref={element=>{tabsRef.current[index]=element;}} id={`task-tab-${panel.id}`} key={panel.id} type="button" role="tab" aria-selected={active===panel.id} aria-controls={`task-panel-${panel.id}`} tabIndex={active===panel.id?0:-1} onClick={()=>setActive(panel.id)} onKeyDown={event=>onKeyDown(event,index)}>{panel.label}{panel.count!==undefined&&<span>{panel.count}</span>}</button>)}</div>
    {panels.map(panel=><div className="approvedTaskPanel" id={`task-panel-${panel.id}`} key={panel.id} role="tabpanel" aria-labelledby={`task-tab-${panel.id}`} hidden={active!==panel.id}>{panel.content}</div>)}
  </section>;
}
