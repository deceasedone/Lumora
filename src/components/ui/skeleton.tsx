import type { CSSProperties } from "react"

import { cn } from "@/lib/utils"

// Placeholder block shown where content is still loading.
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden style={style} className={cn("animate-pulse rounded-md bg-[var(--muted)]", className)} />
}
