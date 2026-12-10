"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { BookText, HardDrive, ListTodo, Music2, Timer } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useAuthStatus } from "@/components/require-auth"
import { countGuestData } from "@/utils/guest-store"
import { openGuestNudge, snoozeGuestNudge, subscribeGuestNudge, type NudgeReason } from "@/utils/guest-nudge"
import { cn } from "@/lib/utils"

const TITLES: Record<NudgeReason, string> = {
  todos: "Your tasks are saved in this browser only",
  journal: "Your journal is saved in this browser only",
  music: "Your music setup is saved in this browser only",
  lobby: "Focus rooms need an account",
  manual: "You're using Lumora as a guest",
}

const BODY =
  "Your todos, journal entries and music preferences stay in this browser. Clearing site data, a private window or another device won't have them. Create a free account to save them for good — everything you've made so far comes with you."

const LOBBY_BODY =
  "Lobbies put you in a room with other people, so you need a name to go by. Create a free account — everything you've made as a guest comes with you."

type Counts = { todos: number; journal: number; sessions: number }

function Stat({ icon: Icon, label }: { icon: typeof ListTodo; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--muted)] px-2.5 py-1 text-xs text-[var(--muted-foreground)]">
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {label}
    </span>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// Mounted once for the whole app; anything can open it via guest-nudge.ts.
export function GuestNudgeDialog() {
  const router = useRouter()
  const pathname = usePathname()
  const [reason, setReason] = useState<NudgeReason | null>(null)
  const [counts, setCounts] = useState<Counts | null>(null)

  useEffect(
    () =>
      subscribeGuestNudge((next) => {
        setReason(next)
        countGuestData().then(setCounts, () => setCounts(null))
      }),
    []
  )

  const close = () => {
    if (reason !== "lobby") snoozeGuestNudge()
    setReason(null)
  }

  const goToAuth = (mode: "signup" | "login") => {
    const next = reason === "lobby" ? "/lobby" : pathname || "/dashboard"
    setReason(null)
    router.push(`/auth?${mode === "signup" ? "mode=signup&" : ""}next=${encodeURIComponent(next)}`)
  }

  const stats = counts
    ? [
        counts.todos ? { icon: ListTodo, label: plural(counts.todos, "task", "tasks") } : null,
        counts.journal ? { icon: BookText, label: plural(counts.journal, "journal entry", "journal entries") } : null,
        counts.sessions ? { icon: Timer, label: plural(counts.sessions, "focus session", "focus sessions") } : null,
        { icon: Music2, label: "Playlist & sounds" },
      ].filter((s): s is { icon: typeof ListTodo; label: string } => s !== null)
    : []

  return (
    <Dialog open={reason !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary)]/15 text-[var(--primary)]">
            <HardDrive className="h-5 w-5" aria-hidden />
          </div>
          <DialogTitle>{reason ? TITLES[reason] : ""}</DialogTitle>
          <DialogDescription className="leading-relaxed">
            {reason === "lobby" ? LOBBY_BODY : BODY}
          </DialogDescription>
        </DialogHeader>

        {stats.length > 0 && reason !== "lobby" && (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted-foreground)]">
              In this browser
            </p>
            <div className="flex flex-wrap gap-2">
              {stats.map((s) => (
                <Stat key={s.label} icon={s.icon} label={s.label} />
              ))}
            </div>
          </div>
        )}

        <div className="mt-2 flex flex-col gap-2">
          <Button onClick={() => goToAuth("signup")}>Create free account</Button>
          <Button variant="outline" onClick={() => goToAuth("login")}>
            I already have an account
          </Button>
          <Button variant="ghost" className="text-[var(--muted-foreground)]" onClick={close}>
            {reason === "lobby" ? "Not now" : "Maybe later"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Small reminder in the header that nothing is on an account yet.
export function GuestChip({ className }: { className?: string }) {
  const status = useAuthStatus()
  if (status !== "anon") return null
  return (
    <button
      type="button"
      onClick={() => openGuestNudge("manual")}
      title="Saved in this browser only — create an account to keep it"
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--muted)] px-3 py-1 text-xs font-medium text-[var(--muted-foreground)] transition-colors hover:border-[var(--primary)] hover:text-[var(--foreground)]",
        className
      )}
    >
      <HardDrive className="h-3.5 w-3.5" aria-hidden />
      Guest
    </button>
  )
}
