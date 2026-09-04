"use client"

import { useEffect } from "react"
import {
  allSessionSavedDataAtom,
  AllVideosListAtom,
  dailyGoalAtom,
} from "@/context/data"
import { LOFI_CHANNELS } from "@/data/lofi"
import {
  getAllVideoList,
  getDailyGoalIDB,
  getSavedSessionDataIDB,
  updateVideoList,
} from "@/utils/idb.util"
import { useSetAtom } from "jotai"

import { getSessions, restoreSession } from "@/utils/api"
import { toDateKey } from "@/lib/date"

import { useSettingsSync } from "@/hooks/use-settings-sync"

export function JotaiInitializer() {
  useSettingsSync()

  const setVideoList = useSetAtom(AllVideosListAtom)
  const setDailyGoal = useSetAtom(dailyGoalAtom)
  const setAllSessions = useSetAtom(allSessionSavedDataAtom)

  useEffect(() => {
    ;(async () => {
      // Turns the httpOnly refresh cookie back into an in-memory access token.
      const signedIn = await restoreSession()

      const videosData = await getAllVideoList()
      if (videosData && videosData.length > 0) {
        setVideoList(videosData)
      } else {
        for (const channel of LOFI_CHANNELS) {
          await updateVideoList(channel)
        }
        setVideoList(LOFI_CHANNELS)
      }

      const goalData = await getDailyGoalIDB()
      if (goalData) {
        setDailyGoal(goalData)
      }

      const localSessions = await getSavedSessionDataIDB()
      if (localSessions.length > 0) setAllSessions(localSessions)

      // The account is authoritative — a cleared browser gets its history back.
      if (signedIn) {
        try {
          const since = new Date()
          since.setDate(since.getDate() - 120)
          const remote = await getSessions(toDateKey(since))
          const merged = new Map(localSessions.map((s) => [s.id, s]))
          for (const r of remote) {
            merged.set(r.id, {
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
            })
          }
          setAllSessions(Array.from(merged.values()))
        } catch (error) {
          console.error("Couldn't load focus history from your account:", error)
        }
      }
    })()
  }, [setAllSessions, setDailyGoal, setVideoList])

  return null
}
