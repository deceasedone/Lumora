"use client"

import { useCallback } from "react"
import { useSetAtom } from "jotai"
import { useTheme } from "next-themes"

import {
  AllVideosListAtom,
  CurrentlyPlayingMediaAtom,
  dailyGoalAtom,
  playerVolumeAtom,
  PomodoroDurationsAtom,
} from "@/context/data"
import {
  ambientMixAtom,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_POMODORO,
  lastWallpaperIdAtom,
  notificationSettingsAtom,
  stickyNotesAtom,
  worldClockAtom,
} from "@/context/settings"
import { LOFI_CHANNELS, tidyRetiredDefaults, type VideoItem } from "@/data/lofi"
import { getSettings, putSettings, type SyncedSettings } from "@/utils/api"
import { getAllVideoList, getDailyGoalIDB, getSetting, setSetting } from "@/utils/idb.util"
import { getAuthStatus } from "@/utils/session"
import { nudgeGuest } from "@/utils/guest-nudge"

const CACHE_KEY = "syncedSettings"

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

async function readRawCache(): Promise<SyncedSettings> {
  return (await getSetting<SyncedSettings>(CACHE_KEY)) ?? {}
}

// Settings used to live under separate keys and stores before they synced to
// the account; fold any of those in so upgrading users keep them.
export async function readCachedSettings(): Promise<SyncedSettings> {
  const cache = await readRawCache()
  const folded: SyncedSettings = { ...cache }

  if (folded.ambientMix === undefined) {
    const legacy = await getSetting<SyncedSettings["ambientMix"]>("ambientMix")
    if (legacy) folded.ambientMix = legacy
  }
  if (folded.lastWallpaperId === undefined) {
    const legacy = await getSetting<string>("lastWallpaperId")
    if (legacy) folded.lastWallpaperId = String(legacy)
  }
  if (folded.worldClockLocations === undefined) {
    const legacy = await getSetting<SyncedSettings["worldClockLocations"]>("worldClockLocations")
    if (legacy?.length) folded.worldClockLocations = legacy
  }
  if (folded.playlist === undefined) {
    const legacy = await getAllVideoList()
    if (legacy.length) folded.playlist = legacy.map(({ id, title, url, author }) => ({ id, title, url, author }))
  }
  if (folded.dailyGoalMs === undefined) {
    const legacy = await getDailyGoalIDB()
    if (typeof legacy === "number") folded.dailyGoalMs = legacy
  }

  if (!same(folded, cache)) await setSetting(CACHE_KEY, folded)
  return folded
}

export function useApplySettings() {
  const setDailyGoal = useSetAtom(dailyGoalAtom)
  const setPomodoro = useSetAtom(PomodoroDurationsAtom)
  const setNotifications = useSetAtom(notificationSettingsAtom)
  const setVolume = useSetAtom(playerVolumeAtom)
  const setCurrentMedia = useSetAtom(CurrentlyPlayingMediaAtom)
  const setPlaylist = useSetAtom(AllVideosListAtom)
  const setAmbientMix = useSetAtom(ambientMixAtom)
  const setWallpaper = useSetAtom(lastWallpaperIdAtom)
  const setWorldClock = useSetAtom(worldClockAtom)
  const setStickyNotes = useSetAtom(stickyNotesAtom)
  const { setTheme } = useTheme()

  // fillDefaults settles the "not loaded yet" atoms on first boot, so widgets
  // stop waiting even when nothing was ever saved.
  return useCallback(
    (s: SyncedSettings, { fillDefaults = false } = {}) => {
      if (typeof s.dailyGoalMs === "number") setDailyGoal(s.dailyGoalMs)
      if (s.pomodoro) setPomodoro({ ...DEFAULT_POMODORO, ...s.pomodoro })
      if (s.notifications) setNotifications({ ...DEFAULT_NOTIFICATIONS, ...s.notifications })
      if (typeof s.playerVolume === "number") setVolume([s.playerVolume])
      if (s.lastChannel) setCurrentMedia({ type: "video", src: s.lastChannel })
      if (s.theme) setTheme(s.theme)

      const saved = s.playlist ? tidyRetiredDefaults(s.playlist) : undefined
      if (saved?.length) {
        setPlaylist(saved.map((v, i) => ({ id: v.id ?? `saved-${i}`, title: v.title, url: v.url, author: v.author ?? "" }) as VideoItem))
      } else if (fillDefaults || (s.playlist && !saved?.length)) {
        setPlaylist(LOFI_CHANNELS)
      }

      if (s.ambientMix) setAmbientMix({ active: s.ambientMix.active ?? [], volumes: s.ambientMix.volumes ?? {} })
      else if (fillDefaults) setAmbientMix({ active: [], volumes: {} })

      if (s.lastWallpaperId !== undefined) setWallpaper(s.lastWallpaperId)
      else if (fillDefaults) setWallpaper("")

      if (s.worldClockLocations) setWorldClock(s.worldClockLocations)
      else if (fillDefaults) setWorldClock([])

      if (s.stickyNotes) setStickyNotes(s.stickyNotes)
      else if (fillDefaults) setStickyNotes([])
    },
    [setDailyGoal, setPomodoro, setNotifications, setVolume, setCurrentMedia, setPlaylist, setAmbientMix, setWallpaper, setWorldClock, setStickyNotes, setTheme]
  )
}

/**
 * Pulls the account's settings and merges them with this device's: the
 * account wins key by key, and anything only this device has is pushed up.
 */
export async function reconcileSettingsWithAccount(apply: (s: SyncedSettings) => void) {
  const local = await readCachedSettings()
  const { data: remote } = await getSettings()
  const merged: SyncedSettings = { ...local, ...(remote ?? {}) }

  const onlyLocal = (Object.keys(local) as (keyof SyncedSettings)[]).filter(
    (key) => remote?.[key] === undefined && local[key] !== undefined
  )

  await setSetting(CACHE_KEY, merged)
  apply(merged)

  if (onlyLocal.length) {
    const patch = Object.fromEntries(onlyLocal.map((key) => [key, local[key]])) as SyncedSettings
    await putSettings(patch)
  }
}

let saveChain: Promise<void> = Promise.resolve()

// Writes a patch locally first, then pushes only what actually changed.
// Serialised so two quick saves can't overwrite each other's cache write.
export function saveSettings(patch: SyncedSettings): Promise<void> {
  saveChain = saveChain
    .then(async () => {
      const current = await readRawCache()
      const changed = (Object.keys(patch) as (keyof SyncedSettings)[]).filter(
        (key) => !same(patch[key], current[key])
      )
      if (!changed.length) return

      const diff = Object.fromEntries(changed.map((key) => [key, patch[key]])) as SyncedSettings
      await setSetting(CACHE_KEY, { ...current, ...diff })

      if (typeof window === "undefined") return
      if (getAuthStatus() !== "authed") {
        // Defaults get written on first load too; only nudge for real choices.
        const playingSounds = changed.includes("ambientMix") && (diff.ambientMix?.active?.length ?? 0) > 0
        const addedVideo =
          changed.includes("playlist") && (diff.playlist?.length ?? 0) > (current.playlist?.length ?? 0)
        if (playingSounds || addedVideo) nudgeGuest("music")
        return
      }
      await putSettings(diff)
    })
    .catch((error) => {
      console.error("Couldn't sync settings to your account.", error)
    })
  return saveChain
}
