import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { accessCookieOptions, refreshCookieOptions } from "../lib/auth-session.ts";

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
  const shell = read("app/components/app-shell-client.tsx");
  assert.match(refresher, /inFlightRef/);
  assert.match(refresher, /navigator\.locks\.request/);
  assert.match(refresher, /sinertegia:last-session-refresh/);
  assert.match(refresher, /withFallbackLease/);
  assert.match(refresher, /REFRESH_INTERVAL_MS = 10 \* 60 \* 1000/);
  assert.match(refresher, /visibilitychange/);
  assert.match(shell, /<SessionRefresher \/>/);
  assert.match(resume, /window\.location\.replace\("\/dashboard"\)/);
});
