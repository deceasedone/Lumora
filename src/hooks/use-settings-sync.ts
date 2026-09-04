"use client"

import { useCallback, useEffect, useRef } from "react"
import { useAtom, useSetAtom } from "jotai"
import { useTheme } from "next-themes"

import {
  CurrentlyPlayingMediaAtom,
  dailyGoalAtom,
  playerVolumeAtom,
  PomodoroDurationsAtom,
} from "@/context/data"
import {
  DEFAULT_NOTIFICATIONS,
  DEFAULT_POMODORO,
  notificationSettingsAtom,
  settingsReadyAtom,
} from "@/context/settings"
import { getSettings, putSettings, type SyncedSettings } from "@/utils/api"
import { getAuthStatus, whenAuthResolved } from "@/utils/session"
import { getSetting, setSetting } from "@/utils/idb.util"

const LOCAL_KEY = "syncedSettings"

// Local cache paints instantly; the server is the cross-device source of truth.
export function useSettingsSync() {
  const [ready, setReady] = useAtom(settingsReadyAtom)
  const setDailyGoal = useSetAtom(dailyGoalAtom)
  const setPomodoro = useSetAtom(PomodoroDurationsAtom)
  const setNotifications = useSetAtom(notificationSettingsAtom)
  const setVolume = useSetAtom(playerVolumeAtom)
  const setCurrentMedia = useSetAtom(CurrentlyPlayingMediaAtom)
  const { setTheme } = useTheme()

  const applied = useRef(false)

  const apply = useCallback(
    (s: SyncedSettings) => {
      if (typeof s.dailyGoalMs === "number") setDailyGoal(s.dailyGoalMs)
      if (s.pomodoro) setPomodoro({ ...DEFAULT_POMODORO, ...s.pomodoro })
      if (s.notifications) setNotifications({ ...DEFAULT_NOTIFICATIONS, ...s.notifications })
      if (typeof s.playerVolume === "number") setVolume([s.playerVolume])
      if (s.lastChannel) setCurrentMedia({ type: "video", src: s.lastChannel })
      if (s.theme) setTheme(s.theme)
    },
    [setDailyGoal, setPomodoro, setNotifications, setVolume, setCurrentMedia, setTheme]
  )

  useEffect(() => {
    if (applied.current) return
    applied.current = true

    ;(async () => {
      const cached = await getSetting<SyncedSettings>(LOCAL_KEY)
      if (cached) apply(cached)

      await whenAuthResolved()

      if (getAuthStatus() === "authed") {
        try {
          const { data } = await getSettings()
          if (data && Object.keys(data).length > 0) {
            apply(data)
            await setSetting(LOCAL_KEY, data)
          }
        } catch (error) {
          console.error("Settings sync failed; using local values.", error)
        }
      }
      setReady(true)
    })()
  }, [apply, setReady])

  return ready
}

// Writes a patch locally first, then pushes it. Never blocks the UI.
export async function saveSettings(patch: SyncedSettings) {
  const current = (await getSetting<SyncedSettings>(LOCAL_KEY)) ?? {}
  await setSetting(LOCAL_KEY, { ...current, ...patch })

  if (typeof window === "undefined" || getAuthStatus() !== "authed") return
  try {
    await putSettings(patch)
  } catch (error) {
    console.error("Couldn't sync settings to your account.", error)
  }
}
