"use client"

import { useEffect, useRef } from "react"
import { useSetAtom } from "jotai"

import { allSessionSavedDataAtom } from "@/context/data"
import { useAuthStatus } from "@/components/require-auth"
import type { SessionData } from "@/components/stopwatch"
import { toDateKey } from "@/lib/date"
import {
  readCachedSettings,
  reconcileSettingsWithAccount,
  useApplySettings,
} from "@/hooks/use-settings-sync"
import { createSession, getSessions, restoreSession, type FocusSessionRow } from "@/utils/api"
import { getSavedSessionDataIDB } from "@/utils/idb.util"
import { accountReady } from "@/utils/local-data"
import { getCurrentUser } from "@/utils/session"

const HISTORY_DAYS = 120
const MAX_BACKFILL = 50

function fromRow(r: FocusSessionRow): SessionData {
  return {
    id: r.id,
    mode: r.mode,
    date: r.date.slice(0, 10),
    startTime: new Date(r.started_at).getTime(),
    endTime: new Date(r.ended_at).getTime(),
    actualFocusTime: Number(r.actual_focus_ms) || 0,
    totalPauseTime: Number(r.total_pause_ms) || 0,
    wasCompleted: r.was_completed,
    completedFocusSession: r.completed_focus_sessions ?? undefined,
    completedBreaks: r.completed_breaks ?? undefined,
  }
}

export function JotaiInitializer() {
  const applySettings = useApplySettings()
  const setAllSessions = useSetAtom(allSessionSavedDataAtom)
  const status = useAuthStatus()
  const syncedFor = useRef<string | null>(null)

  // Boot: paint from this device's cache first, then restore the session.
  useEffect(() => {
    ;(async () => {
      applySettings(await readCachedSettings(), { fillDefaults: true })

      const localSessions = await getSavedSessionDataIDB()
      if (localSessions.length) setAllSessions(localSessions)

      await restoreSession()
    })()
  }, [applySettings, setAllSessions])

  // Runs for every sign-in, not just boot, so signing in without a reload
  // still pulls the account's settings and history.
  useEffect(() => {
    if (status !== "authed") return
    const user = getCurrentUser()
    if (!user || syncedFor.current === user.id) return
    syncedFor.current = user.id

    ;(async () => {
      // Clears another account's data (reloading) and moves guest data in.
      await accountReady()

      try {
        await reconcileSettingsWithAccount(applySettings)
      } catch (error) {
        console.error("Settings sync failed; using this device's values.", error)
      }

      try {
        const since = new Date()
        since.setDate(since.getDate() - HISTORY_DAYS)
        const sinceKey = toDateKey(since)

        const [local, remote] = await Promise.all([getSavedSessionDataIDB(), getSessions(sinceKey)])
        const merged = new Map(local.map((s) => [s.id, s]))
        for (const row of remote) merged.set(row.id, fromRow(row))
        setAllSessions(Array.from(merged.values()))

        // Sessions whose upload failed (offline, server asleep) only exist here.
        // The write is idempotent on the session id, so retrying is safe.
        const remoteIds = new Set(remote.map((r) => r.id))
        const pending = local
          .filter((s) => !remoteIds.has(s.id) && s.date >= sinceKey && s.endTime > s.startTime)
          .slice(-MAX_BACKFILL)
        for (const s of pending) {
          await createSession({
            id: s.id,
            mode: s.mode,
            date: s.date,
            startTime: s.startTime,
            endTime: s.endTime,
            actualFocusTime: Math.round(s.actualFocusTime),
            totalPauseTime: Math.round(s.totalPauseTime ?? 0),
            wasCompleted: s.wasCompleted,
            completedFocusSession: s.completedFocusSession,
            completedBreaks: s.completedBreaks,
          }).catch(() => undefined)
        }
      } catch (error) {
        console.error("Couldn't load focus history from your account:", error)
      }
    })()
  }, [status, applySettings, setAllSessions])

  return null
}
