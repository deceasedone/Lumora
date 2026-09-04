"use client"

import { useMemo } from "react"
import { useAtomValue } from "jotai"

import { allSessionSavedDataAtom, currentSessionFocusMsAtom } from "@/context/data"
import { todayKey } from "@/lib/date"

// Completed focus time today plus whatever the timer is currently accruing.
export function useTodayFocusMs(): number {
  const sessions = useAtomValue(allSessionSavedDataAtom)
  const running = useAtomValue(currentSessionFocusMsAtom)

  return useMemo(() => {
    const today = todayKey()
    const banked = sessions
      .filter((s) => s.date === today)
      .reduce((sum, s) => sum + (s.actualFocusTime || 0), 0)
    return banked + Math.max(0, running)
  }, [sessions, running])
}
