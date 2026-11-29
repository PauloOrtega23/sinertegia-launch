"use client";
import { ApiErrorState } from "../components/api-error-state";
export default function ProjectsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) { return <ApiErrorState title="Proyectos" error={error} reset={reset} />; }
