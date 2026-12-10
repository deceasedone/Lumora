import { atom } from "jotai"

import type { CityTimezone } from "@/data/timezones"

export const ONE_HOUR = 60 * 60 * 1000
export const ONE_MINUTE = 60 * 1000

export interface PomodoroSettings {
  focus: number
  break: number
  longBreak: number
  cyclesUntilLongBreak: number
}

export interface NotificationSettings {
  sound: boolean
  desktop: boolean
}

export const DEFAULT_POMODORO: PomodoroSettings = {
  focus: 25 * ONE_MINUTE,
  break: 5 * ONE_MINUTE,
  longBreak: 15 * ONE_MINUTE,
  cyclesUntilLongBreak: 4,
}

export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  sound: true,
  desktop: true,
}

export const notificationSettingsAtom = atom<NotificationSettings>(DEFAULT_NOTIFICATIONS)

export const settingsReadyAtom = atom<boolean>(false)

export const openSettingsAtom = atom<boolean>(false)

export type AmbientMix = { active: string[]; volumes: Record<string, number> }

// null means "not read from the local cache yet", so components can tell a
// saved empty value apart from one that simply hasn't loaded.
export const ambientMixAtom = atom<AmbientMix | null>(null)
export const lastWallpaperIdAtom = atom<string | null>(null)
export const worldClockAtom = atom<CityTimezone[] | null>(null)

// Immersive-mode sticky notes; null until settings have loaded.
export const stickyNotesAtom = atom<import("@/utils/api").StickyNoteData[] | null>(null)
