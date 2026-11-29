"use client";

const REFRESH_LOCK = "sinertegia-session-refresh";
const LAST_REFRESH_KEY = "sinertegia:last-session-refresh";
const LEASE_KEY = "sinertegia:session-refresh-lease";
const RECENT_REFRESH_MS = 60 * 1000;
const LEASE_MS = 30 * 1000;

export type SessionRefreshResult = "refreshed" | "recent" | "unauthorized" | "unavailable";

function lastRefreshIsRecent(now = Date.now()) {
  const recent = Number(window.localStorage.getItem(LAST_REFRESH_KEY) ?? "0");
  return Number.isFinite(recent) && now - recent < RECENT_REFRESH_MS;
}

async function performRefresh(): Promise<SessionRefreshResult> {
  if (lastRefreshIsRecent()) return "recent";
  try {
    const response = await fetch("/api/auth/refresh", { method: "POST", cache: "no-store" });
    if (response.ok) {
      window.localStorage.setItem(LAST_REFRESH_KEY, String(Date.now()));
      return "refreshed";
    }
    return response.status === 401 ? "unauthorized" : "unavailable";
  } catch {
    return "unavailable";
  }
}

async function withFallbackLease(): Promise<SessionRefreshResult> {
  const now = Date.now();
  const owner = window.crypto.randomUUID();
  let current: { owner?: string; expiresAt?: number } | null = null;
  try {
    current = JSON.parse(window.localStorage.getItem(LEASE_KEY) ?? "null");
  } catch {
    window.localStorage.removeItem(LEASE_KEY);
  }
  if (current?.expiresAt && current.expiresAt > now) {
    return lastRefreshIsRecent(now) ? "recent" : "unavailable";
  }
  window.localStorage.setItem(LEASE_KEY, JSON.stringify({ owner, expiresAt: now + LEASE_MS }));
  const acquired = JSON.parse(window.localStorage.getItem(LEASE_KEY) ?? "null") as { owner?: string } | null;
  if (acquired?.owner !== owner) return "unavailable";
  try {
    return await performRefresh();
  } finally {
    const latest = JSON.parse(window.localStorage.getItem(LEASE_KEY) ?? "null") as { owner?: string } | null;
    if (latest?.owner === owner) window.localStorage.removeItem(LEASE_KEY);
  }
}

export function createSingleFlight<T>() {
  let active: Promise<T> | null = null;
  return (task: () => Promise<T>) => {
    if (active) return active;
    active = task().finally(() => {
      active = null;
    });
    return active;
  };
}

const runSingleRefresh = createSingleFlight<SessionRefreshResult>();

export function coordinatedSessionRefresh(): Promise<SessionRefreshResult> {
  return runSingleRefresh(async () => {
    if (navigator.locks) {
      return navigator.locks.request(REFRESH_LOCK, performRefresh);
    }
    return withFallbackLease();
  });
}

export function safeSessionReturnTo(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}
