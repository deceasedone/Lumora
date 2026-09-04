"use client"

import { useEffect, useRef } from "react"
import { useAtomValue } from "jotai"

import { isPomodoroBreakAtom, timerAtom } from "@/context/data"
import { formatTimeMain } from "@/lib/utils"

const BASE_TITLE = "Lumora"

// Puts the countdown in the tab title, which is the only place a user
// looking at another tab can see it.
export function TimerTitle() {
  const time = useAtomValue(timerAtom)
  const isBreak = useAtomValue(isPomodoroBreakAtom)
  const restore = useRef(false)

  useEffect(() => {
    if (time > 0) {
      restore.current = true
      document.title = `${formatTimeMain(time)} ${isBreak ? "☕" : "•"} ${BASE_TITLE}`
    } else if (restore.current) {
      restore.current = false
      document.title = BASE_TITLE
    }
  }, [time, isBreak])

  useEffect(() => () => { document.title = BASE_TITLE }, [])

  return null
}
