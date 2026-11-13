"use client";
import { ApiErrorState } from "../components/api-error-state";
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) { return <ApiErrorState title="El dashboard" error={error} reset={reset} />; }
