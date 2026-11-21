"use client";

import { useEffect, useRef } from "react";
import { coordinatedSessionRefresh } from "./session-refresh-coordinator";

const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

export function SessionRefresher() {
  const lastAttemptRef = useRef(Date.now());
  const inFlightRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    const refresh = () => {
      if (inFlightRef.current) return inFlightRef.current;
      lastAttemptRef.current = Date.now();
      const execute = async () => {
        const result = await coordinatedSessionRefresh();
        if (result === "unauthorized") window.location.assign("/login?expired=1");
      };
      const request = execute().catch(() => undefined).finally(() => {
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
