"use client";

import { useEffect, useState } from "react";
import { coordinatedSessionRefresh, safeSessionReturnTo } from "./session-refresh-coordinator";

export function ResumeSession({ returnTo }: { returnTo?: string }) {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    void coordinatedSessionRefresh()
      .then((result) => {
        if (result === "refreshed" || result === "recent") {
          window.location.replace(safeSessionReturnTo(returnTo));
        } else if (result === "unauthorized") {
          window.location.replace("/login?expired=1");
        }
        else if (active) setChecking(false);
      })
      .catch(() => {
        if (active) setChecking(false);
      });
    return () => { active = false; };
  }, [returnTo]);

  return checking ? <p className="notice" role="status">Comprobando tu sesión…</p> : null;
}
