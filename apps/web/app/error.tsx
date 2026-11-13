"use client";

import { ApiErrorState } from "./components/api-error-state";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ApiErrorState title="Esta sección" error={error} reset={reset} />;
}
