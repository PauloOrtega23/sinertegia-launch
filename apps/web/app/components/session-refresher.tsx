"use client";

import { useEffect, useRef } from "react";

const REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const RECENT_REFRESH_MS = 60 * 1000;
const REFRESH_LOCK = "sinertegia-session-refresh";
const LAST_REFRESH_KEY = "sinertegia:last-session-refresh";
const LEASE_KEY = "sinertegia:session-refresh-lease";

async function withFallbackLease(task: () => Promise<void>) {
  const now = Date.now();
  const owner = crypto.randomUUID();
  const current = JSON.parse(localStorage.getItem(LEASE_KEY) ?? "null") as {owner?: string;expiresAt?: number} | null;
  if (current?.expiresAt && current.expiresAt > now) return;
  localStorage.setItem(LEASE_KEY, JSON.stringify({owner, expiresAt: now + 30_000}));
  const acquired = JSON.parse(localStorage.getItem(LEASE_KEY) ?? "null") as {owner?: string} | null;
  if (acquired?.owner !== owner) return;
  try { await task(); }
  finally {
    const latest = JSON.parse(localStorage.getItem(LEASE_KEY) ?? "null") as {owner?: string} | null;
    if (latest?.owner === owner) localStorage.removeItem(LEASE_KEY);
  }
}

export function SessionRefresher() {
  const lastAttemptRef = useRef(Date.now());
  const inFlightRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    const refresh = () => {
      if (inFlightRef.current) return inFlightRef.current;
      lastAttemptRef.current = Date.now();
      const execute = async () => {
        const recent = Number(localStorage.getItem(LAST_REFRESH_KEY) ?? "0");
        if (Date.now() - recent < RECENT_REFRESH_MS) return;
        const response = await fetch("/api/auth/refresh", { method: "POST", cache: "no-store" });
        if (response.ok) localStorage.setItem(LAST_REFRESH_KEY, String(Date.now()));
        else if (response.status === 401) window.location.assign("/login?expired=1");
      };
      const coordinate = async () => {
        if (navigator.locks) await navigator.locks.request(REFRESH_LOCK, execute);
        else await withFallbackLease(execute);
      };
      const request = coordinate().catch(() => undefined).finally(() => {
        inFlightRef.current = null;
      });
      inFlightRef.current = request;
      return request;
    };

    const interval = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && Date.now() - lastAttemptRef.current >= REFRESH_INTERVAL_MS) {
        void refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return null;
}
