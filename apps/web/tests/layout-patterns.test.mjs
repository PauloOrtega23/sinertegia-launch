import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (path) => readFileSync(resolve(import.meta.dirname, '..', path), 'utf8');

test('EqualHeightGrid expresa igualdad por fila sin imponer columnas globales', () => {
  const component = read('app/components/equal-height-grid.tsx');
  const styles = read('app/layout-patterns.css');
  assert.match(component, /className=\{`equalHeightGrid \$\{className\}`\.trim\(\)\}/);
  assert.match(styles, /\.equalHeightGrid\{?[^}]*align-items:stretch/);
  assert.doesNotMatch(styles, /\.equalHeightGrid\{[^}]*grid-template-columns/);
  assert.match(styles, /@media\(max-width:700px\)/);
});

test('los grupos equivalentes adoptan el patrón y conservan paneles especiales independientes', () => {
  const clients = read('app/clients/page.tsx');
  const profile = read('app/clients/[id]/page.tsx');
  const projects = read('app/projects/page.tsx');
  const tasks = read('app/tasks/[id]/page.tsx');
  const requests = read('app/requests/page.tsx');
  assert.match(clients, /EqualHeightGrid as="section" className="clientMetrics"/);
  assert.match(clients, /EqualHeightGrid className="clientCardGrid"/);
  assert.match(profile, /EqualHeightGrid className="profileMiniGrid"/);
  assert.match(projects, /EqualHeightGrid as="section" className="roleScopeGrid"/);
  assert.match(projects, /EqualHeightGrid className="portfolioCards"/);
  assert.match(tasks, /TaskWorkspaceTabs panels=\{panels\}/);
  assert.match(tasks, /className="approvedTaskSummary"/);
  assert.match(requests, /EqualHeightGrid as="section" className="requestsOverviewV6"/);
  assert.doesNotMatch(read('app/agenda/page.tsx'), /EqualHeightGrid/);
  assert.doesNotMatch(read('app/chat/page.tsx'), /EqualHeightGrid/);
});

test('el skeleton del Dashboard refleja filas de dos y tres tarjetas', () => {
  const source = read('app/components/workspace-skeleton.tsx');
  const styles = read('app/dashboard-previews.css');
  assert.match(source, /PreviewSkeletonGrid count=\{2\} className="skeletonPreviewOperationsV7"/);
  assert.match(source, /PreviewSkeletonGrid count=\{3\} className="skeletonPreviewSupportV7"/);
  assert.match(styles, /\.skeletonPreviewOperationsV7\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
  assert.match(styles, /\.skeletonPreviewSupportV7\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}/);
});

test('el detalle de tarea usa dos columnas, pestañas accesibles y conserva el orden responsive', () => {
  const source = read('app/tasks/[id]/page.tsx');
  const tabs = read('app/tasks/[id]/task-workspace-tabs.tsx');
  const styles = read('app/approved-redesign.css');
  assert.match(source, /className="approvedTaskColumns"/);
  assert.match(source, /aria-label="Información contextual de la tarea"/);
  assert.match(tabs, /role="tablist"/);
  assert.match(tabs, /role="tabpanel"/);
  assert.match(tabs, /ArrowRight/);
  assert.match(styles, /\.approvedTaskColumns\{[^}]*grid-template-columns:minmax\(0,2\.05fr\) minmax\(285px,\.82fr\)/);
  assert.match(styles, /@media\(max-width:850px\)[\s\S]*?\.approvedTaskColumns\{grid-template-columns:1fr\}/);
});

test('la capa canónica se carga después de las iteraciones Premium heredadas', () => {
  const layout = read('app/layout.tsx');
  const premium = layout.indexOf('import "./premium-v6.css"');
  const design = layout.indexOf('import "./design-system.css"');
  const patterns = layout.indexOf('import "./layout-patterns.css"');
  const approved = layout.indexOf('import "./approved-redesign.css"');
  assert.ok(premium >= 0 && design > premium && patterns > design && approved > patterns);
  const styles = read('app/design-system.css');
  assert.match(styles, /--sl-page:#071A2F/);
  assert.match(styles, /--sl-font-title:Sora,Inter/);
  assert.match(styles, /--sl-control-height:42px/);
  assert.match(styles, /\.shellV3 :where\(\.field,input,select,textarea\):focus-visible/);
});

function relativeLuminance(hex) {
  const channels = hex.match(/[0-9a-f]{2}/gi).map((value) => Number.parseInt(value, 16) / 255);
  const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(foreground, background) {
  const values = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test('el perfil superior conserva nombre completo accesible y roles reales', () => {
  const source = read('app/components/app-shell-client.tsx');
  assert.match(source, /roleLabel=isAdmin\?"Administrador":"Integrante"/);
  assert.match(source, /aria-label=\{`Perfil de \$\{user\.nombre\}, \$\{roleLabel\}`\}/);
  assert.match(source, /title=\{user\.nombre\}/);
});

test('el nombre y el rol del perfil cumplen contraste WCAG AA sobre marfil', () => {
  const styles = read('app/premium-v3.css');
  assert.ok(contrast('#0C203A', '#FBF9F5') >= 4.5);
  assert.ok(contrast('#5F6E82', '#FBF9F5') >= 4.5);
  assert.match(styles, /\.topbarIdentity \.topbarUser\{[^}]*background:transparent;[^}]*color:#0c203a/);
  assert.match(styles, /\.topbarIdentityText small\{[^}]*color:#5f6e82/);
  assert.match(styles, /\.topbarIdentityText\{[^}]*max-width:175px/);
  assert.match(styles, /text-overflow:ellipsis;white-space:nowrap/);
  assert.match(styles, /@media\(max-width:390px\)/);
});
