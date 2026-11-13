
/**
 * Confirmación administrativa mínima tras respuesta explícita
 * de una cuenta autorizada.
 *
 * Las reglas de conflicto entre múltiples respuestas
 * todavía dependen de P-06.
 */
export type ClientReview = {
  decision: string;
  createdAt: Date;
};

export function mayConfirmDeliverable(
  visible: boolean,
  current: string,
  latest: ClientReview | null
): boolean {
  return (
    visible &&
    current !== "APPROVED" &&
    latest?.decision === "APPROVE"
  );
}
