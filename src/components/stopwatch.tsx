"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  allSessionSavedDataAtom,
  currentSessionFocusMsAtom,
  isPomodoroBreakAtom,
  PomodoroDurationsAtom,
  timerAtom,
  timerCommandAtom,
  timerStatusAtom,
} from "@/context/data"
import { useWakeLock } from "@/hooks/use-wake-lock"
import { FloatingTimerPortal, useFloatingTimer } from "./floating-timer"
import { saveSessionDataIDB } from "@/utils/idb.util"
import { todayKey } from "@/lib/date"
import { useAtom, useAtomValue, useSetAtom } from "jotai"
import {
  ChevronDownIcon,
  ClockIcon,
  HourglassIcon,
  PauseIcon,
  PictureInPicture2Icon,
  PlayIcon,
  RotateCcwIcon,
  SkipForwardIcon,
  StopCircleIcon,
  TimerIcon,
} from "lucide-react"

import { formatTimeMain } from "@/lib/utils"
import { notify, playChime } from "@/lib/alerts"
import { notificationSettingsAtom } from "@/context/settings"
import { createSession } from "@/utils/api"
import { getAuthStatus } from "@/utils/session"
import { BREAK_ACTIVITIES, BREAK_QUOTES } from "@/data/lofi"
import { toast } from "sonner"

import { Button } from "./ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu"

type Mode = "stopwatch" | "pomodoro" | "countdown"
type PomodoroPhase = "focus" | "break"

export interface PomodoroStats {
  completedFocusSession: number
  completedBreaks: number
  pomoFocusTime: number
  cycleStartTime: number
  cycleEndTime: number
}

export interface SessionData extends Partial<PomodoroStats> {
  id: string
  mode: Mode
  date: string
  startTime: number
  endTime: number
  wasCompleted: boolean
  totalPauseTime?: number
  actualFocusTime: number
}

const COUNTDOWN_OPTIONS = [
  { label: "10 minutes", value: 10 * 60 * 1000 },
  { label: "15 minutes", value: 15 * 60 * 1000 },
  { label: "30 minutes", value: 30 * 60 * 1000 },
  { label: "45 minutes", value: 45 * 60 * 1000 },
  { label: "60 minutes", value: 60 * 60 * 1000 },
]

function CustomCountdown({ onStart }: { onStart: (ms: number) => void }) {
  const [minutes, setMinutes] = useState("20")

  const submit = () => {
    const n = Number(minutes)
    if (!Number.isFinite(n) || n < 1 || n > 480) return
    onStart(Math.round(n) * 60 * 1000)
  }

  return (
    <div
      className="flex items-center gap-1 px-2 py-1.5"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <input
        type="number"
        min={1}
        max={480}
        value={minutes}
        onChange={(e) => setMinutes(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault()
            submit()
          }
        }}
        aria-label="Custom countdown minutes"
        className="h-8 w-16 rounded-[calc(var(--radius)-3px)] border border-[var(--border)] bg-[var(--input)] px-2 text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
      />
      <span className="text-xs text-[var(--muted-foreground)]">min</span>
      <Button size="sm" variant="outline" className="ml-auto h-8" onClick={submit}>
        Start
      </Button>
    </div>
  )
}

export function Stopwatch() {
  // Global states
  const setPomoBreak = useSetAtom(isPomodoroBreakAtom)
  const setSaveAllSession = useSetAtom(allSessionSavedDataAtom)
  const setSessionFocus = useSetAtom(currentSessionFocusMsAtom)
  const pomodoroDuration = useAtomValue(PomodoroDurationsAtom)
  const notifications = useAtomValue(notificationSettingsAtom)

  const POMO_FOCUS_DURATION = pomodoroDuration.focus
  const POMO_BREAK_DURATION = pomodoroDuration.break

  // STATES
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false)
  const [time, setTime] = useAtom(timerAtom)
  const [mode, setMode] = useState<Mode>("stopwatch")
  const [pomodoroPhase, setPomodoroPhase] = useState<PomodoroPhase>("focus")
  const [isTransitioning, setIsTransitionging] = useState<boolean>(false)

  const [isPaused, setIsPaused] = useState<boolean>(false)
  const [pauseStartTime, setPauseStartTime] = useState<number | null>(null)
  const [totalPauseTime, setTotalPauseTime] = useState(0)

  // Session States
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null)
  const [pomodoroStats, setPomodoroStats] = useState<PomodoroStats>({
    completedFocusSession: 0,
    completedBreaks: 0,
    pomoFocusTime: pomodoroDuration.focus,
    cycleStartTime: 0,
    cycleEndTime: 0,
  })

  // Refs
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const phaseTransitionRef = useRef<boolean>(false)

  // Wall-clock anchors. Display is always derived from Date.now(), so background
  // tab throttling can slow repaints but never lose time.
  const clockRef = useRef<{
    deadline: number | null
    runStart: number | null
    carried: number
  }>({ deadline: null, runStart: null, carried: 0 })

  const readClock = useCallback(
    (currentMode: Mode): number => {
      const c = clockRef.current
      if (currentMode === "stopwatch") {
        return c.carried + (c.runStart === null ? 0 : Date.now() - c.runStart)
      }
      if (c.deadline === null) return Math.max(0, c.carried)
      return Math.max(0, c.deadline - Date.now())
    },
    []
  )

  const countdownTotalRef = useRef<number>(0)

  const armCountdown = useCallback((durationMs: number) => {
    countdownTotalRef.current = durationMs
    clockRef.current = { deadline: Date.now() + durationMs, runStart: null, carried: 0 }
  }, [])

  const armStopwatch = useCallback(() => {
    clockRef.current = { deadline: null, runStart: Date.now(), carried: 0 }
  }, [])

  const freezeClock = useCallback((currentMode: Mode) => {
    const c = clockRef.current
    if (currentMode === "stopwatch") {
      c.carried += c.runStart === null ? 0 : Date.now() - c.runStart
      c.runStart = null
    } else {
      c.carried = c.deadline === null ? c.carried : Math.max(0, c.deadline - Date.now())
      c.deadline = null
    }
  }, [])

  const resumeClock = useCallback((currentMode: Mode) => {
    const c = clockRef.current
    if (currentMode === "stopwatch") {
      c.runStart = Date.now()
    } else {
      c.deadline = Date.now() + Math.max(0, c.carried)
      c.carried = 0
    }
  }, [])

  const resetClock = useCallback(() => {
    clockRef.current = { deadline: null, runStart: null, carried: 0 }
  }, [])

  const getRandomItem = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]

  // One place for every "your phase ended" signal: chime, OS notification, toast.
  const announce = useCallback(
    (title: string, body: string, kind: "focus" | "break") => {
      if (notifications.sound) playChime(kind)
      if (notifications.desktop) notify(title, body)
      toast(title, { description: body, duration: 6000 })
    },
    [notifications.sound, notifications.desktop]
  )

  // Functions

  const startNewSession = useCallback(async () => {
    try {
      const now = Date.now()

      const newSessionId = `${mode}_${now}_${Math.random()
        .toString(36)
        .slice(2, 11)}`

      // Setting the session states
      setSessionId(newSessionId)
      setSessionStartTime(now)

      // Reset pause tracking for new session
      setTotalPauseTime(0)
      setPauseStartTime(null)
      setIsPaused(false)

      if (mode === "pomodoro") {
        setPomodoroStats({
          completedFocusSession: 0,
          completedBreaks: 0,
          pomoFocusTime: pomodoroDuration.focus,
          cycleStartTime: now,
          cycleEndTime: 0,
        })
      }
    } catch {
      console.error("Error starting new session")
    }
  }, [mode, pomodoroDuration.focus])

  const endCurrentSession = useCallback(
    async (wasCompleted: boolean = false) => {
      if (!sessionId || !sessionStartTime) return

      try {
        const now = Date.now()
        let finalPauseTime = totalPauseTime

        if (isPaused && pauseStartTime) finalPauseTime += now - pauseStartTime

        let actualFocusTime = 0
        const totalSessionDuration = now - sessionStartTime

        actualFocusTime = Math.max(0, totalSessionDuration - finalPauseTime)

        const sessionData: SessionData = {
          id: sessionId,
          mode,
          date: todayKey(),
          startTime: sessionStartTime,
          endTime: now,
          wasCompleted,
          totalPauseTime: finalPauseTime,
          actualFocusTime: Math.max(0, actualFocusTime),
        }

        if (mode === "pomodoro") {
          sessionData.completedFocusSession =
            pomodoroStats.completedFocusSession
          sessionData.completedBreaks = pomodoroStats.completedBreaks
          sessionData.cycleStartTime = pomodoroStats.cycleStartTime
          sessionData.cycleEndTime = pomodoroStats.cycleEndTime
        }

        await saveSessionDataIDB(sessionData)

        // Fire-and-forget: IndexedDB already holds it, and the POST is
        // idempotent on the session id so a retry can't double-count.
        // Guests keep it locally; it's uploaded when they create an account.
        if (getAuthStatus() === "authed") void createSession({
          id: sessionData.id,
          mode: sessionData.mode,
          date: sessionData.date,
          startTime: sessionData.startTime,
          endTime: sessionData.endTime,
          actualFocusTime: Math.round(sessionData.actualFocusTime),
          totalPauseTime: Math.round(sessionData.totalPauseTime ?? 0),
          wasCompleted: sessionData.wasCompleted,
          completedFocusSession: sessionData.completedFocusSession,
          completedBreaks: sessionData.completedBreaks,
        }).catch((error) => console.error("Session not synced to your account:", error))

        setSaveAllSession((prev) => {
          const filteredPrev = prev.filter((s) => s.id !== sessionId)
          return [...filteredPrev, sessionData]
        })
      } catch (error) {
        console.error("Error ending session:", error)
      } finally {
        setSessionFocus(0)
        // Reset session state
        setSessionId(null)
        setSessionStartTime(null)
        setTotalPauseTime(0)
        setPauseStartTime(null)
        setIsPaused(false)
      }
    },
    [
      sessionId,
      sessionStartTime,
      totalPauseTime,
      isPaused,
      pauseStartTime,
      mode,
      pomodoroStats,
      setSaveAllSession,
      setSessionFocus,
    ]
  )

  const startStopwatch = useCallback(async () => {
    try {
      if (sessionId) return

      await startNewSession()
      armStopwatch()
      setIsTimerRunning(true)
      setMode("stopwatch")
      setTime(0)
      phaseTransitionRef.current = false
    } catch (error) {
      console.error("Error starting stopwatch:", error)
    }
  }, [sessionId, startNewSession, armStopwatch, setTime])

  const handleStop = useCallback(async () => {
    try {
      setIsTimerRunning(false)

      // End current session before resetting states
      if (sessionId) await endCurrentSession(false)

      const now = Date.now()
      resetClock()

      if (mode === "stopwatch") {
        setTime(0)
      } else if (mode === "countdown") {
        setTime(0)
      } else {
        setTime(POMO_FOCUS_DURATION)
        setPomodoroPhase("focus")
        setPomodoroStats((prev) => ({ ...prev, cycleEndTime: now }))
        setIsTransitionging(false)
        phaseTransitionRef.current = false
      }

      setIsPaused(false)
      setPauseStartTime(null)
      setTotalPauseTime(0)
    } catch (error) {
      console.error("Error in handleStop:", error)
    }
  }, [sessionId, mode, endCurrentSession, POMO_FOCUS_DURATION, resetClock, setTime])

  const handleStartPause = useCallback(async () => {
    if (!isTimerRunning || !sessionId) return

    const now = Date.now()

    try {
      if (isPaused) {
        if (pauseStartTime) {
          const pauseDuration = now - pauseStartTime
          setTotalPauseTime((prev) => prev + pauseDuration)
        }
        resumeClock(mode)
        setIsPaused(false)
        setPauseStartTime(null)
      } else {
        freezeClock(mode)
        setIsPaused(true)
        setPauseStartTime(now)
      }
    } catch (error) {
      console.error("Error in handleStartPause:", error)
    }
  }, [isTimerRunning, sessionId, isPaused, pauseStartTime, mode, freezeClock, resumeClock])

  const startPomodoro = useCallback(async () => {
    if (sessionId && mode !== "pomodoro") await endCurrentSession(false)

    setMode("pomodoro")
    setPomodoroPhase("focus")
    armCountdown(POMO_FOCUS_DURATION)
    setTime(POMO_FOCUS_DURATION)

    await startNewSession()
    setIsTimerRunning(true)
  }, [sessionId, mode, endCurrentSession, POMO_FOCUS_DURATION, startNewSession, armCountdown, setTime])

  const startCountdown = useCallback(
    async (duration: number) => {
      try {
        if (sessionId && mode !== "countdown") await endCurrentSession(false)

        setMode("countdown")
        armCountdown(duration)
        setTime(duration)

        await startNewSession()
        setIsTimerRunning(true)
      } catch (error) {
        console.error("Error starting countdown:", error)
      }
    },
    [sessionId, mode, endCurrentSession, startNewSession, armCountdown, setTime]
  )

  // NEW: Skip Phase Function
  const handleSkipPhase = useCallback(() => {
    if (mode !== "pomodoro" || !isTimerRunning || isTransitioning) return

    clockRef.current.deadline = Date.now()
    clockRef.current.carried = 0
    setTime(0)
  }, [mode, isTimerRunning, isTransitioning, setTime])

  const handlePomodoroPhaseEnd = useCallback(async () => {
    if (isTransitioning || phaseTransitionRef.current) return

    setIsTransitionging(true)
    phaseTransitionRef.current = true

    try {
      if (pomodoroPhase === "focus") {
        const completed = pomodoroStats.completedFocusSession + 1
        setPomodoroStats((prev) => ({
          ...prev,
          completedFocusSession: completed,
        }))

        const isLongBreak = completed % pomodoroDuration.cyclesUntilLongBreak === 0
        const breakMs = isLongBreak ? pomodoroDuration.longBreak : POMO_BREAK_DURATION

        announce(
          isLongBreak ? "Long break" : "Break time",
          `${Math.round(POMO_FOCUS_DURATION / 60000)} min of focus done. ${getRandomItem(BREAK_ACTIVITIES)}.`,
          "break"
        )

        setPomoBreak(true)
        setPomodoroPhase("break")
        armCountdown(breakMs)
        setTime(breakMs)
      } else if (pomodoroPhase === "break") {
        // Increment completed breaks
        setPomodoroStats((prev) => ({
          ...prev,
          completedBreaks: prev.completedBreaks + 1,
        }))

        announce("Back to focus", getRandomItem(BREAK_QUOTES), "focus")
        setPomoBreak(false)
        setPomodoroPhase("focus")
        armCountdown(POMO_FOCUS_DURATION)
        setTime(POMO_FOCUS_DURATION)
      }

      // NOTE: Removed session saving here to prevent double counting
      // Session will only be saved when the entire pomodoro session ends
    } catch (error) {
      console.error("Error in phase transition:", error)
    } finally {
      setTimeout(() => {
        setIsTransitionging(false)
        phaseTransitionRef.current = false
      }, 750)
    }
  }, [
    pomodoroPhase,
    isTransitioning,
    POMO_BREAK_DURATION,
    POMO_FOCUS_DURATION,
    setPomoBreak,
    armCountdown,
    setTime,
    announce,
    pomodoroStats.completedFocusSession,
    pomodoroDuration.cyclesUntilLongBreak,
    pomodoroDuration.longBreak,
  ])

  const handleCountdownEnd = useCallback(async () => {
    try {
      announce("Time's up", "Your countdown finished.", "focus")
      setIsTimerRunning(false)
      resetClock()
      if (sessionId) await endCurrentSession(true)
      setTime(0)
    } catch (error) {
      console.error("Error ending countdown:", error)
    }
  }, [sessionId, endCurrentSession, resetClock, setTime, announce])

  const formatTime = useCallback(formatTimeMain, [])

  const getTimerTransitionStatus = useCallback(() => {
    if (isTransitioning) return "Transitioning..."
    if (mode === "stopwatch")
      return !isTimerRunning
        ? "Stopwatch Stopped"
        : isPaused
          ? "Stopwatch Paused"
          : "Stopwatch Running"
    if (mode === "countdown")
      return !isTimerRunning ? "Countdown Stopped" : isPaused ? "Countdown Paused" : "Countdown Active"
    const pomoPhase = pomodoroPhase === "focus" ? "Focus" : "Break"
    const stateText = !isTimerRunning ? "Stopped" : isPaused ? "Paused" : "Active"
    return `Pomodoro ${pomoPhase} ${stateText}`
  }, [mode, isTimerRunning, isPaused, pomodoroPhase, isTransitioning])

  // Timer Effect — repaints from the wall clock; never accumulates ticks.
  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }

    if (!isTimerRunning || isTransitioning || isPaused) return

    let ended = false

    const tick = () => {
      const value = readClock(mode)
      setTime(value)
      if (mode === "stopwatch") {
        setSessionFocus(value)
      } else if (!(mode === "pomodoro" && pomodoroPhase === "break")) {
        const total = mode === "pomodoro" ? POMO_FOCUS_DURATION : countdownTotalRef.current
        setSessionFocus(Math.max(0, total - value))
      }

      if (value > 0 || ended || mode === "stopwatch") return
      ended = true
      if (mode === "pomodoro") handlePomodoroPhaseEnd()
      else handleCountdownEnd()
    }

    tick()
    intervalRef.current = setInterval(tick, 250)

    // Throttled background tabs stop firing the interval; resync on return.
    const onVisible = () => {
      if (document.visibilityState === "visible") tick()
    }
    document.addEventListener("visibilitychange", onVisible)

    return () => {
      document.removeEventListener("visibilitychange", onVisible)
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [
    mode,
    isTimerRunning,
    isPaused,
    isTransitioning,
    readClock,
    setTime,
    setSessionFocus,
    pomodoroPhase,
    POMO_FOCUS_DURATION,
    handlePomodoroPhaseEnd,
    handleCountdownEnd,
  ])

  // Share state with the floating timer and keep the screen on while timing.
  const setTimerStatus = useSetAtom(timerStatusAtom)
  const [timerCommand, setTimerCommand] = useAtom(timerCommandAtom)
  const floating = useFloatingTimer()
  useWakeLock(isTimerRunning && !isPaused)

  useEffect(() => {
    setTimerStatus({ running: isTimerRunning, paused: isPaused, mode, isBreak: pomodoroPhase === "break" })
  }, [isTimerRunning, isPaused, mode, pomodoroPhase, setTimerStatus])

  useEffect(() => {
    if (!timerCommand) return
    setTimerCommand(null)
    if (!isTimerRunning || isTransitioning) return
    if (timerCommand.type === "toggle") void handleStartPause()
    else void handleStop()
  }, [timerCommand, setTimerCommand, isTimerRunning, isTransitioning, handleStartPause, handleStop])

  return (
    <>
      <FloatingTimerPortal target={floating.window} />
      <div className="flex h-full w-full items-center justify-center">
        {/* Desktop Layout */}
        <div className="hidden lg:flex lg:w-full lg:items-center lg:justify-between lg:gap-4 lg:px-2">
          <div className="min-w-0 flex-1">
            <div
              className="truncate font-mono text-2xl font-bold xl:text-3xl"
              role="timer"
              aria-live="off"
              aria-label={`${getTimerTransitionStatus()}, ${formatTime(time)} remaining`}
            >
              {formatTime(time)}
            </div>
          </div>
          {(isTimerRunning && (
            <div className="flex shrink-0 gap-1">
              <Button
                onClick={handleStartPause}
                variant="outline"
                size="sm"
                disabled={isTransitioning}
                className="h-10 w-10"
              >
                {isPaused ? (
                  <PlayIcon className="h-4 w-4" />
                ) : (
                  <PauseIcon className="h-4 w-4" />
                )}
              </Button>

              {/* Skip Phase Button - Only show for Pomodoro */}
              {mode === "pomodoro" && (
                <Button
                  onClick={handleSkipPhase}
                  variant="outline"
                  size="sm"
                  disabled={isTransitioning}
                  className="h-10 w-10"
                  title={`Skip ${pomodoroPhase === "focus" ? "Focus" : "Break"}`}
                >
                  <SkipForwardIcon className="h-4 w-4" />
                </Button>
              )}

              {floating.supported && (
                <Button
                  onClick={() => void (floating.isOpen ? floating.close() : floating.open())}
                  variant="outline"
                  size="sm"
                  className="h-10 w-10"
                  title={floating.isOpen ? "Close the floating timer" : "Pop out a floating timer that stays on top"}
                  aria-label={floating.isOpen ? "Close the floating timer" : "Pop out the timer"}
                  aria-pressed={floating.isOpen}
                >
                  <PictureInPicture2Icon className="h-4 w-4" />
                </Button>
              )}

              <Button
                onClick={handleStop}
                variant={isTimerRunning ? "destructive" : "outline"}
                size="sm"
                disabled={isTransitioning}
                className="h-10 w-10"
              >
                {isTimerRunning ? (
                  <StopCircleIcon className="h-4 w-4" />
                ) : (
                  <RotateCcwIcon className="h-4 w-4" />
                )}
              </Button>
            </div>
          )) || (
            <div className="flex grow justify-end gap-2">
              {/* Stopwatch Button */}
              <Button
                onClick={startStopwatch}
                variant="outline"
                disabled={isTransitioning}
                title="Start Stopwatch"
                className="group overflow-hidden transition-all duration-300"
              >
                <div className="flex items-center">
                  <TimerIcon className="h-4 w-4 shrink-0" />
                  <div className="grid grid-cols-[0fr] opacity-0 transition-all duration-500 ease-in-out group-hover:ml-2 group-hover:grid-cols-[1fr] group-hover:opacity-100">
                    <span className="min-w-0 overflow-hidden whitespace-nowrap">
                      Stopwatch
                    </span>
                  </div>
                </div>
              </Button>

              {/* Countdown Button */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    disabled={isTransitioning}
                    title="Start Countdown"
                    className="group overflow-hidden transition-all duration-300"
                  >
                    <div className="flex items-center">
                      <ClockIcon className="h-4 w-4 shrink-0" />
                      <div className="grid grid-cols-[0fr] opacity-0 transition-all duration-500 ease-in-out group-hover:ml-2 group-hover:grid-cols-[1fr] group-hover:opacity-100">
                        <span className="min-w-0 overflow-hidden whitespace-nowrap">
                          Countdown
                        </span>
                      </div>
                      <ChevronDownIcon className="ml-1 h-3 w-3 shrink-0" />
                    </div>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {COUNTDOWN_OPTIONS.map((option) => (
                    <DropdownMenuItem
                      key={option.value}
                      onClick={() => startCountdown(option.value)}
                    >
                      {option.label}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <CustomCountdown onStart={startCountdown} />
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Pomodoro Button */}
              <Button
                onClick={startPomodoro}
                variant="outline"
                disabled={isTransitioning}
                title="Start Pomodoro"
                className="group overflow-hidden transition-all duration-300"
              >
                <div className="flex items-center">
                  <HourglassIcon className="h-4 w-4 shrink-0" />
                  <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 ease-in-out group-hover:ml-2 group-hover:max-w-[100px] group-hover:opacity-100">
                    Pomodoro
                  </span>
                </div>
              </Button>
            </div>
          )}
        </div>

        {/* Mobile/Tablet Layout */}
        <div className="mx-auto w-full max-w-md px-4 lg:hidden">
          {/* Timer Display */}
          <div className="mb-8 text-center">
            <div className="mb-3 font-mono text-4xl font-bold md:text-5xl">
              {formatTime(time)}
            </div>
            <div className="text-muted-foreground text-sm">
              {getTimerTransitionStatus()}
            </div>
          </div>

          {/* Control Buttons when timer is running */}
          {isTimerRunning && (
            <div className="mb-6 flex justify-center gap-3">
              <Button
                onClick={handleStartPause}
                variant="outline"
                size="lg"
                disabled={isTransitioning}
                className="flex items-center gap-2"
              >
                {isPaused ? (
                  <>
                    <PlayIcon className="h-4 w-4" />
                    Resume
                  </>
                ) : (
                  <>
                    <PauseIcon className="h-4 w-4" />
                    Pause
                  </>
                )}
              </Button>

              {/* Skip Phase Button - Only show for Pomodoro */}
              {mode === "pomodoro" && (
                <Button
                  onClick={handleSkipPhase}
                  variant="outline"
                  size="lg"
                  disabled={isTransitioning}
                  className="flex items-center gap-2"
                >
                  <SkipForwardIcon className="h-4 w-4" />
                  Skip
                </Button>
              )}

              <Button
                onClick={handleStop}
                variant="destructive"
                size="lg"
                disabled={isTransitioning}
                className="flex items-center gap-2"
              >
                <StopCircleIcon className="h-4 w-4" />
                Stop
              </Button>
            </div>
          )}

          {/* Start Buttons when timer is not running */}
          {!isTimerRunning && (
            <div className="space-y-3">
              {/* First Row: Stopwatch and Countdown */}
              <div className="grid grid-cols-2 gap-3">
                <Button
                  onClick={startStopwatch}
                  variant="outline"
                  size="lg"
                  disabled={isTransitioning}
                  className="flex h-12 items-center justify-center gap-2"
                >
                  <TimerIcon className="h-4 w-4" />
                  <span>Stopwatch</span>
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="lg"
                      disabled={isTransitioning}
                      className="flex h-12 items-center justify-center gap-2"
                    >
                      <ClockIcon className="h-4 w-4" />
                      <span>Countdown</span>
                      <ChevronDownIcon className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="center" className="w-48">
                    {COUNTDOWN_OPTIONS.map((option) => (
                      <DropdownMenuItem
                        key={option.value}
                        onClick={() => startCountdown(option.value)}
                      >
                        {option.label}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <CustomCountdown onStart={startCountdown} />
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* Second Row: Pomodoro */}
              <Button
                onClick={startPomodoro}
                variant="outline"
                size="lg"
                disabled={isTransitioning}
                className="flex h-12 w-full items-center justify-center gap-2"
              >
                <HourglassIcon className="h-4 w-4" />
                <span>Pomodoro</span>
              </Button>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
