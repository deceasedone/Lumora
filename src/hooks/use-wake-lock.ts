"use client"

import { useEffect } from "react"

type WakeLockSentinelLike = { release: () => Promise<void>; released?: boolean }

// Keeps the screen from sleeping while `active` (a running timer, immersive
// mode). Browsers drop the lock when the tab is hidden, so it's re-requested
// when the tab comes back. Unsupported browsers simply don't get it.
export function useWakeLock(active: boolean) {
  useEffect(() => {
    const api = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinelLike> } })
      .wakeLock
    if (!active || !api) return

    let sentinel: WakeLockSentinelLike | null = null
    let cancelled = false

    const acquire = async () => {
      if (document.visibilityState !== "visible" || (sentinel && !sentinel.released)) return
      try {
        sentinel = await api.request("screen")
        if (cancelled) void sentinel.release()
      } catch {
        // Denied (battery saver, policy); nothing to do.
      }
    }

    void acquire()
    document.addEventListener("visibilitychange", acquire)
    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", acquire)
      void sentinel?.release().catch(() => {})
    }
  }, [active])
}
