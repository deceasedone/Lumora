import { LOFI_CHANNELS, VideoItem } from "@/data/lofi"
import { atom } from "jotai"

import { DEFAULT_POMODORO, type PomodoroSettings } from "@/context/settings"

import { SessionData } from "@/components/stopwatch"



export interface TodosInfo {
  completed: number
  total: number
}

export const allTodosAtom = atom<import("@/utils/api").Todo[]>([])

// A set of ambient sounds to start together (a Space), with their volumes.
// AudioManager applies it and clears it.
export const ambientRequestAtom = atom<{ volumes: Record<string, number> } | null>(null)

export const openSpacesAtom = atom<boolean>(false)

export const commandPaletteOpenAtom = atom<boolean>(false)

// Commands the palette sends to the immersive page ("at" makes repeats distinct).
export const immersiveActionAtom = atom<{ type: "note" | "shuffle"; at: number } | null>(null)

// A Space picked outside immersive mode; the immersive page applies it on open.
export const pendingSpaceAtom = atom<string | null>(null)

// Whose todos are loaded: a user id or "guest". A different value means reload.
export const todosLoadedForAtom = atom<string | null>(null)

export const todosLoadingAtom = atom<boolean>(false)

// Focus accrued by the session that is running right now, in ms.
// Counts up in every mode, unlike timerAtom which counts down for timers.
export const currentSessionFocusMsAtom = atom<number>(0)

const ONE_HOUR = 60 * 60 * 1000

export const playerVolumeAtom = atom<number[]>([50])

export const isMediaPlayingAtom = atom<boolean>(false)

// Where the dashboard wants the video drawn; null on every other page.
export const playerSlotAtom = atom<HTMLElement | null>(null)

export const MediaProgressAtom = atom<number>(0)

export const MediaDurationAtom = atom<number>(0)

export const AllVideosListAtom = atom<VideoItem[]>(LOFI_CHANNELS)

// Channels that failed to embed during this visit; prev/next steps over them.
export const unplayableChannelsAtom = atom<ReadonlySet<string>>(new Set<string>())

export const CurrentlyPlayingMediaAtom = atom<{
  type: "lofi" | "video"
  src: string
} | null>({ type: "lofi", src: LOFI_CHANNELS[0].url })

export const dailyGoalAtom = atom<number>(2 * ONE_HOUR)

export const timerAtom = atom<number>(0)

// What the timer is doing, for views outside the Stopwatch (the floating timer).
export const timerStatusAtom = atom<{
  running: boolean
  paused: boolean
  mode: "stopwatch" | "pomodoro" | "countdown"
  isBreak: boolean
}>({ running: false, paused: false, mode: "stopwatch", isBreak: false })

// Requests from those views; the Stopwatch acts on them.
export const timerCommandAtom = atom<{ type: "toggle" | "stop"; at: number } | null>(null)

export const isPomodoroBreakAtom = atom<boolean>(false)

export const PomodoroDurationsAtom = atom<PomodoroSettings>(DEFAULT_POMODORO)

export const allSessionSavedDataAtom = atom<SessionData[]>([])

export const showAbsoluteFocusAtom = atom<boolean>(false)

export const openAmbientDrawerAtom = atom<boolean>(false)

export const openJournalAtom = atom<boolean>(false)

export const motivationModalOpenAtom = atom<boolean>(false)

export const factModalOpenAtom = atom<boolean>(false)

const defaultTodosInfo: TodosInfo = { completed: 0, total: 0 }

export const todoInfoAtom = atom<TodosInfo>(defaultTodosInfo)

