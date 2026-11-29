import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { accessCookieOptions, refreshCookieOptions } from "../lib/auth-session.ts";
import { createSingleFlight, safeSessionReturnTo } from "../app/components/session-refresh-coordinator.ts";

const read = (path) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");

test("las cookies internas conservan duración y protecciones aprobadas", () => {
  assert.deepEqual(accessCookieOptions(true), {
    httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 900,
  });
  assert.deepEqual(refreshCookieOptions(true), {
    httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 1_209_600,
  });
});

test("la renovación rota tokens en servidor y no los expone al navegador", () => {
  const route = read("app/api/auth/refresh/route.ts");
  assert.match(route, /cookieStore\.get\(REFRESH_COOKIE_NAME\)/);
  assert.match(route, /fetch\(`\$\{apiBaseUrl\}\/auth\/refresh`/);
  assert.match(route, /response\.cookies\.set\(ACCESS_COOKIE_NAME/);
  assert.match(route, /response\.cookies\.set\(REFRESH_COOKIE_NAME/);
  assert.match(route, /NextResponse\.json\(\{ ok: true \}\)/);
  assert.doesNotMatch(route, /NextResponse\.json\(data\)/);
});

test("la interfaz coordina la renovación entre pestañas y recupera sesiones", () => {
  const refresher = read("app/components/session-refresher.tsx");
  const resume = read("app/components/resume-session.tsx");
  const coordinator = read("app/components/session-refresh-coordinator.ts");
  const proxy = read("proxy.ts");
  const shell = read("app/components/app-shell-client.tsx");
  assert.match(refresher, /inFlightRef/);
  assert.match(refresher, /coordinatedSessionRefresh/);
  assert.match(resume, /coordinatedSessionRefresh/);
  assert.match(coordinator, /navigator\.locks\.request/);
  assert.match(coordinator, /sinertegia:last-session-refresh/);
  assert.match(coordinator, /withFallbackLease/);
  assert.match(refresher, /REFRESH_INTERVAL_MS = 10 \* 60 \* 1000/);
  assert.match(refresher, /visibilitychange/);
  assert.match(shell, /<SessionRefresher \/>/);
  assert.match(resume, /safeSessionReturnTo\(returnTo\)/);
  assert.doesNotMatch(proxy, /auth\/refresh/);
  assert.match(proxy, /login\.searchParams\.set\("resume", "1"\)/);
});

test("la restauración rechaza redirecciones externas", () => {
  assert.equal(safeSessionReturnTo("/projects?scope=member"), "/projects?scope=member");
  assert.equal(safeSessionReturnTo("https://evil.example"), "/dashboard");
  assert.equal(safeSessionReturnTo("//evil.example"), "/dashboard");
  assert.equal(safeSessionReturnTo(undefined), "/dashboard");
});

test("una renovación revocada elimina ambas cookies HttpOnly", () => {
  const route = read("app/api/auth/refresh/route.ts");
  assert.match(route, /status === 401/);
  assert.match(route, /response\.cookies\.delete\(ACCESS_COOKIE_NAME\)/);
  assert.match(route, /response\.cookies\.delete\(REFRESH_COOKIE_NAME\)/);
  assert.match(route, /Cache-Control", "no-store"/);
});

test("las renovaciones concurrentes de una pestaña comparten una sola petición", async () => {
  const singleFlight = createSingleFlight();
  let calls = 0;
  const refresh = () => singleFlight(async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 10));
    return "refreshed";
  });

  const results = await Promise.all([refresh(), refresh(), refresh()]);

  assert.equal(calls, 1);
  assert.deepEqual(results, ["refreshed", "refreshed", "refreshed"]);
});
