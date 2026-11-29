import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const baseURL=process.env.VISUAL_QA_BASE_URL??"http://localhost:3010";
const email=process.env.VISUAL_QA_EMAIL;
const password=process.env.VISUAL_QA_PASSWORD;
if(!email||!password)throw new Error("VISUAL_QA_EMAIL y VISUAL_QA_PASSWORD son obligatorias");
const output=resolve(process.cwd(),"../../docs/qa/visual-redesign-2026-11-17");
const sizes=[
  {name:"1440",width:1440,height:900},
  {name:"1024",width:1024,height:900},
  {name:"768",width:768,height:1024},
  {name:"390",width:390,height:844},
];
const modules=[
  {name:"entregables",path:"/deliverables"},
  {name:"productividad",path:"/productivity"},
  {name:"usuarios",path:"/users"},
  {name:"tarea-detalle",path:null},
  {name:"chat",path:"/chat"},
];
for(const item of [...modules.map(item=>item.name),"sidebar"])await mkdir(resolve(output,item),{recursive:true});

const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900},locale:"es-MX",timezoneId:"America/Mexico_City",reducedMotion:"reduce"});
const page=await context.newPage();
const findings={screenshots:[],overflow:[],consoleErrors:[],serverErrors:[],interactions:{},metrics:{}};
page.on("console",message=>{if(message.type()==="error")findings.consoleErrors.push({url:page.url(),text:message.text()});});
page.on("pageerror",error=>findings.consoleErrors.push({url:page.url(),text:error.message}));
page.on("response",response=>{if(response.status()>=500)findings.serverErrors.push({url:response.url(),status:response.status()});});

async function ready(path){
  await page.goto(`${baseURL}${path}`,{waitUntil:"domcontentloaded"});
  await page.waitForLoadState("load");
  await page.addStyleTag({content:"nextjs-portal{display:none!important}"});
  await page.locator("body").waitFor({state:"visible"});
  if(path!=="/login")await page.locator("h1").last().waitFor({state:"visible",timeout:20000});
}
async function inspect(name,size){
  const metrics=await page.evaluate(()=>({viewport:window.innerWidth,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,activeElement:document.activeElement?.getAttribute("aria-label")??document.activeElement?.tagName}));
  findings.metrics[`${name}-${size.name}`]=metrics;
  if(metrics.documentWidth>metrics.viewport+1||metrics.bodyWidth>metrics.viewport+1)findings.overflow.push({name,width:size.name,...metrics});
}
async function capture(name,size,{fullPage=true,suffix=""}={}){
  await inspect(name,size);
  const filename=`${size.name}${suffix}.png`;
  const path=resolve(output,name,filename);
  await page.screenshot({path,fullPage,animations:"disabled",caret:"initial"});
  findings.screenshots.push(`${name}/${filename}`);
}

try{
  await ready("/login");
  await page.locator('input[name="correo"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await Promise.all([page.waitForURL("**/dashboard"),page.locator('button[type="submit"]').click()]);
  if(!await page.getByText("Administrador",{exact:true}).first().isVisible())throw new Error("La sesión QA no muestra el rol Administrador");

  await ready("/tasks?scope=all");
  const taskLink=page.getByRole("link",{name:/Presentar propuestas de logotipo/i}).first();
  await taskLink.waitFor({state:"visible"});
  const taskPath=await taskLink.getAttribute("href");
  if(!taskPath)throw new Error("No se encontró la tarea QA para la vista de detalle");
  modules.find(item=>item.name==="tarea-detalle").path=taskPath;

  for(const size of sizes){
    await page.setViewportSize({width:size.width,height:size.height});
    for(const item of modules){
      await ready(item.path);
      if(item.name==="tarea-detalle"){
        const description=page.getByRole("tab",{name:/Descripción/});
        await description.focus();
        await page.keyboard.press("ArrowRight");
        const checklistSelected=await page.getByRole("tab",{name:/Checklist/}).getAttribute("aria-selected");
        await page.keyboard.press("ArrowRight");
        const commentsSelected=await page.getByRole("tab",{name:/Comentarios/}).getAttribute("aria-selected");
        findings.interactions[`task-tabs-${size.name}`]=checklistSelected==="true"&&commentsSelected==="true";
        await description.click();
        findings.interactions[`task-forms-${size.name}`]=await page.locator('form[action*="tasks"]').count()>0||await page.locator(".approvedInlineForm").count()>0;
      }
      if(item.name==="chat"){
        const connected=page.getByText("Conectado",{exact:true});
        await connected.waitFor({state:"visible",timeout:12000});
        findings.interactions[`chat-connected-${size.name}`]=true;
        if(size.name==="1440"){
          const message=`QA-AUTO validación visual ${Date.now()}`;
          await page.locator('.chatComposer textarea').fill(message);
          await page.locator('.chatComposer button[type="submit"]').click();
          await page.getByText(message,{exact:true}).waitFor({state:"visible",timeout:8000});
          findings.interactions.chatPersistence=true;
        }
      }
      await capture(item.name,size);
    }

    await ready("/dashboard");
    if(size.width>850){
      await page.evaluate(()=>localStorage.setItem("sinertegia.sidebar.collapsed","false"));
      await page.reload({waitUntil:"load"});
      await page.locator("h1").last().waitFor({state:"visible",timeout:20000});
      const content=page.locator("h1").last().locator("xpath=ancestor::main");
      await page.waitForFunction(()=>document.querySelector(".approvedShell:not(.sidebarCollapsed) .contentV3")?.getBoundingClientRect().left>200);
      const expanded=await content.boundingBox();
      await capture("sidebar",size,{fullPage:false,suffix:"-expandido"});
      await page.getByRole("button",{name:"Colapsar menú lateral"}).click();
      await page.locator(".approvedShell.sidebarCollapsed").waitFor({state:"visible"});
      await page.waitForFunction(()=>document.querySelector(".approvedShell.sidebarCollapsed .contentV3")?.getBoundingClientRect().left<100);
      const collapsed=await content.boundingBox();
      findings.interactions[`sidebar-space-${size.name}`]=Boolean(expanded&&collapsed&&collapsed.width>expanded.width&&collapsed.x<expanded.x);
      await capture("sidebar",size,{fullPage:false,suffix:"-colapsado"});
    }else{
      const trigger=page.getByRole("button",{name:"Abrir menú"});
      await trigger.focus();
      await page.keyboard.press("Enter");
      await page.locator(".approvedShell.sidebarDrawerOpen").waitFor({state:"visible"});
      const locked=await page.evaluate(()=>document.body.style.overflow==="hidden");
      await capture("sidebar",size,{fullPage:false,suffix:"-drawer"});
      await page.keyboard.press("Escape");
      const closed=await page.locator(".approvedShell.sidebarDrawerOpen").count()===0;
      const focusReturned=await trigger.evaluate(element=>document.activeElement===element);
      findings.interactions[`drawer-keyboard-${size.name}`]=locked&&closed&&focusReturned;
    }
  }
}finally{
  await writeFile(resolve(output,"visual-results.json"),JSON.stringify(findings,null,2),"utf8");
  await context.close();
  await browser.close();
}

const failedInteractions=Object.entries(findings.interactions).filter(([,value])=>!value);
if(findings.serverErrors.length||findings.overflow.length||failedInteractions.length){
  throw new Error(`QA visual detectó ${findings.serverErrors.length} respuestas 5xx, ${findings.overflow.length} desbordamientos y ${failedInteractions.length} interacciones fallidas`);
}
console.log(`QA_VISUAL_OK capturas=${findings.screenshots.length} erroresConsola=${findings.consoleErrors.length}`);
