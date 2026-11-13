import "./globals.css";
import "./premium.css";
import "./mobile.css";
import "./module-enhancements.css";
import "./operations.css";
import "./requests.css";
import "./evidence.css";
import "./kanban.css";
import "./realtime-chat.css";
import "./reports.css";
import "./gantt.css";
import "./password-recovery.css";
import "./deliverables.css";
import "./agenda-calendar.css";
import "./meetings.css";
import "./workspace-redesign.css";
import "./premium-v3.css";
import "./premium-v4.css";
import "./premium-v5.css";
import "./premium-v6.css";
import "./design-system.css";
import "./dashboard-previews.css";
import "./layout-patterns.css";
import type { Metadata } from "next";
import { Providers } from "./providers";
export const metadata: Metadata = { title: "Sinertegia Launch", description: "Gestión de proyectos" };
export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="es"><body><Providers>{children}</Providers></body></html>;
}
