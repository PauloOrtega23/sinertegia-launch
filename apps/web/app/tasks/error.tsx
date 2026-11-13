"use client";
import { ApiErrorState } from "../components/api-error-state";
export default function TasksError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) { return <ApiErrorState title="Tareas" error={error} reset={reset} />; }
