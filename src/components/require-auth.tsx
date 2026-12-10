"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import {
  clearSession,
  getAuthStatus,
  hadSessionBefore,
  subscribeToAuth,
  type AuthStatus,
} from "@/utils/session"

export function useAuthStatus(): AuthStatus {
  const [status, setStatus] = useState<AuthStatus>("loading")

  useEffect(() => {
    setStatus(getAuthStatus())
    return subscribeToAuth(setStatus)
  }, [])

  return status
}

// Pages anyone can use. Guests get browser-only storage. Someone whose session
// lapsed is different: their data lives on the account, so they go to sign in
// (once — the hint is cleared, so "continue as guest" from there sticks).
export function AllowGuest({ children }: { children: React.ReactNode }) {
  const status = useAuthStatus()

  useEffect(() => {
    if (status !== "anon" || !hadSessionBefore()) return
    clearSession()
    const next = window.location.pathname + window.location.search
    window.location.replace(`/auth?expired=1&next=${encodeURIComponent(next)}`)
  }, [status])

  return <>{children}</>
}

// Gates a page on a live session (lobbies, which need a real identity). The access token lives in memory, so after a
// reload there is a brief window before the refresh cookie is exchanged — we
// hold during that window rather than bouncing the user to /auth.
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const status = useAuthStatus()
  const router = useRouter()

  // localStorage is unavailable during SSR, so this is read after mount only;
  // reading it during render would make the server and client disagree.
  const [returning, setReturning] = useState(false)
  useEffect(() => setReturning(hadSessionBefore()), [])

  useEffect(() => {
    if (status !== "anon") return
    const next = window.location.pathname + window.location.search
    router.replace(`/auth?next=${encodeURIComponent(next)}`)
  }, [status, router])

  // A returning visitor almost certainly has a valid cookie, so render the
  // shell immediately rather than flashing a spinner at them.
  if (status === "authed" || (status === "loading" && returning)) {
    return <>{children}</>
  }

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-3 bg-[var(--background)] text-[var(--foreground)]">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
      <p className="text-sm text-[var(--muted-foreground)]">
        {status === "anon" ? "Redirecting to sign in…" : "Restoring your session…"}
      </p>
    </div>
  )
}
