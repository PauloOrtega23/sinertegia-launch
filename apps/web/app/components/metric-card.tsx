import type { ReactNode } from "react";

export function MetricCard({ label, value, description, icon, tone = "gold" }: { label: string; value: ReactNode; description: string; icon: ReactNode; tone?: "gold" | "blue" | "violet" | "coral" }) {
  return <article className="metricCard">
    <div className={`metricIcon metricIcon${tone[0].toUpperCase()}${tone.slice(1)}`}>{icon}</div>
    <div><p>{label}</p><strong>{value}</strong><small>{description}</small></div>
  </article>;
}
