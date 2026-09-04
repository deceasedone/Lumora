import { atom } from "jotai"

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
