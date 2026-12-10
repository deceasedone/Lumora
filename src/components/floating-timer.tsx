"use client"

import { useCallback, useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { useAtomValue, useSetAtom } from "jotai"
import { PauseIcon, PlayIcon, SquareIcon } from "lucide-react"

import { timerAtom, timerCommandAtom, timerStatusAtom } from "@/context/data"
import { formatTimeMain } from "@/lib/utils"

type PipApi = { requestWindow: (opts: { width: number; height: number }) => Promise<Window> }
const pipApi = () =>
  typeof window === "undefined" ? undefined : (window as Window & { documentPictureInPicture?: PipApi }).documentPictureInPicture

// Copies the page's styles and theme into the floating window, and keeps the
// theme in step if it changes while the window is open.
function mirrorStyles(target: Window) {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const style = target.document.createElement("style")
      style.textContent = Array.from(sheet.cssRules).map((r) => r.cssText).join("\n")
      target.document.head.appendChild(style)
    } catch {
      if (sheet.href) {
        const link = target.document.createElement("link")
        link.rel = "stylesheet"
        link.href = sheet.href
        target.document.head.appendChild(link)
      }
    }
  }
  const sync = () => {
    for (const attr of ["data-theme", "data-scheme", "class", "style"]) {
      const value = document.documentElement.getAttribute(attr)
      if (value === null) target.document.documentElement.removeAttribute(attr)
      else target.document.documentElement.setAttribute(attr, value)
    }
  }
  sync()
  const observer = new MutationObserver(sync)
  observer.observe(document.documentElement, { attributes: true })
  target.addEventListener("pagehide", () => observer.disconnect())
}

/**
 * An always-on-top mini timer (Chrome and Edge's Document Picture-in-Picture),
 * so the countdown stays visible while working in another app.
 */
export function useFloatingTimer() {
  const [win, setWin] = useState<Window | null>(null)
  const supported = typeof window !== "undefined" && !!pipApi()

  const open = useCallback(async () => {
    const api = pipApi()
    if (!api) return
    if (win) {
      win.focus()
      return
    }
    const next = await api.requestWindow({ width: 300, height: 150 })
    mirrorStyles(next)
    next.document.title = "Lumora timer"
    next.addEventListener("pagehide", () => setWin(null))
    setWin(next)
  }, [win])

  const close = useCallback(() => win?.close(), [win])

  // Closing the page closes the floating window with it.
  useEffect(() => () => win?.close(), [win])

  return { supported, isOpen: !!win, open, close, window: win }
}

function MiniTimer() {
  const time = useAtomValue(timerAtom)
  const status = useAtomValue(timerStatusAtom)
  const send = useSetAtom(timerCommandAtom)

  const label = !status.running
    ? "Timer stopped"
    : status.mode === "pomodoro"
      ? status.isBreak
        ? "Break"
        : "Focus"
      : status.mode === "countdown"
        ? "Countdown"
        : "Stopwatch"

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-2 bg-[var(--background)] text-[var(--foreground)]">
      <p className="text-xs font-medium text-[var(--muted-foreground)]">
        {label}
        {status.paused ? " · paused" : ""}
      </p>
      <p className="font-mono text-4xl font-bold tabular-nums">{formatTimeMain(time)}</p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!status.running}
          onClick={() => send({ type: "toggle", at: Date.now() })}
          className="flex h-8 items-center gap-1.5 rounded-md bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-foreground)] disabled:opacity-40"
        >
          {status.paused ? <PlayIcon className="h-3.5 w-3.5" /> : <PauseIcon className="h-3.5 w-3.5" />}
          {status.paused ? "Resume" : "Pause"}
        </button>
        <button
          type="button"
          disabled={!status.running}
          onClick={() => send({ type: "stop", at: Date.now() })}
          className="flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] px-3 text-xs font-semibold disabled:opacity-40"
        >
          <SquareIcon className="h-3.5 w-3.5" />
          Stop
        </button>
      </div>
    </div>
  )
}

export function FloatingTimerPortal({ target }: { target: Window | null }) {
  if (!target) return null
  return createPortal(<MiniTimer />, target.document.body)
}
