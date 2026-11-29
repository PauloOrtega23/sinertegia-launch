import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const app = path.resolve(import.meta.dirname, "../app");
const web = path.resolve(app, "..");
const read = relative => fs.readFileSync(path.resolve(app, relative), "utf8");

test("identidad oficial compartida con Android está incluida", () => {
  const brand=read("components/brand-mark.tsx");
  assert.match(brand,/sinertegia_logo_horizontal_oscuro\.png/);
  assert.match(brand,/sinertegia_logo_horizontal_claro\.png/);
  for (const name of ["sinertegia_logo_horizontal_oscuro.png","sinertegia_logo_horizontal_claro.png","sinertegia_icono_app_1024.png"]) {
    assert.ok(fs.statSync(path.resolve(web,"public/brand",name)).size>1000);
  }
});

test("estilos V4 importados al final para corregir estilos heredados", () => {
  const layout=read("layout.tsx");
  assert.ok(layout.indexOf('"./premium-v4.css"')>layout.indexOf('"./premium-v3.css"'));
});

test("la navegación interna conserva seis pestañas y un indicador visible", () => {
  const project=read("projects/[id]/page.tsx");
  assert.match(project,/workspaceTabsLabel/);
  for(const tab of ["overview","tasks","kanban","gantt","chat","reports"]) assert.match(project,new RegExp('"'+tab+'"'));
});

test("Kanban ofrece vistas en curso, cerradas y todas sin borrar estados", () => {
  const board=read("projects/[id]/kanban-board.tsx");
  const labels=fs.readFileSync(path.resolve(web,"lib/status-labels.ts"),"utf8");
  for(const label of ["En curso","Cerradas","Todas"]) assert.ok(board.includes(label));
  assert.match(board,/kanbanTaskStatuses/);
  for(const state of ["PENDING","ASSIGNED","IN_PROGRESS","PAUSED","IN_REVIEW","COMPLETED","CANCELLED"]) assert.ok(labels.includes(state));
});

test("reportes muestran estados de proyecto localizados", () => {
  const reports=read("reports/page.tsx");
  assert.match(reports,/projectStatusLabels\[item\.estado\]/);
  assert.match(reports,/reportBar/);
});

test("el detalle de tareas distingue visualmente subtareas y dependencias", () => {
  const detail=read("tasks/[id]/page.tsx");
  assert.match(detail,/approvedTaskHero/);
  assert.match(detail,/approvedContextSection/);
  assert.match(detail,/Subtareas/);
  assert.match(detail,/Dependencias/);
});
