"use client";

import { useEffect, useState } from "react";

export function ResumeSession() {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/refresh", { method: "POST", cache: "no-store" })
      .then((response) => {
        if (response.ok) window.location.replace("/dashboard");
        else if (active) setChecking(false);
      })
      .catch(() => {
        if (active) setChecking(false);
      });
    return () => { active = false; };
  }, []);

  return checking ? <p className="notice" role="status">Comprobando tu sesión…</p> : null;
}
