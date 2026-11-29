import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, description, action, pretitle, className = "" }: { eyebrow: string; title: string; description: string; action?: ReactNode; pretitle?: ReactNode; className?: string }) {
  return <header className={`premiumPageHeader premiumPageHeaderV3 ${className}`.trim()}><div><span className="eyebrow">{eyebrow}</span>{pretitle}<h1>{title}</h1><p>{description}</p></div>{action}</header>;
}
