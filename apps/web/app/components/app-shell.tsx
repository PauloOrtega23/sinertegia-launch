import type { ReactNode } from "react";
import { getMe } from "../../lib/api";
import { AppShellClient } from "./app-shell-client";

export async function AppShell({ children }: { children: ReactNode }) {
  const user = await getMe();
  return <AppShellClient user={{ nombre: user.nombre, roles: user.roles, puedeCrearProyectos: Boolean(user.puedeCrearProyectos) }}>{children}</AppShellClient>;
}
