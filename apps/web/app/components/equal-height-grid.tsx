import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  className?: string;
  as?: "div" | "section";
  ariaLabel?: string;
};

/**
 * Grid semántico para grupos de tarjetas equivalentes.
 * Iguala cada fila sin imponer altura a formularios, tablas o paneles no comparables.
 */
export function EqualHeightGrid({ children, className = "", as = "div", ariaLabel }: Props) {
  const Element = as;
  return <Element className={`equalHeightGrid ${className}`.trim()} aria-label={ariaLabel}>{children}</Element>;
}
