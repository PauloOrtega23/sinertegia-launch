"use client";

import { ApiErrorState } from "../components/api-error-state";

export default function ClientsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ApiErrorState title="Clientes" error={error} reset={reset} />;
}
