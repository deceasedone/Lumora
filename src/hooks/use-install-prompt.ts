"use client"

import { useEffect, useState } from "react"

type InstallEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

// Chrome and Edge offer "install" once per page load, early; hold on to it so
// the app can offer it from its own menu (its own window, no browser bars).
let deferred: InstallEvent | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((fn) => fn())

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault()
    deferred = e as InstallEvent
    emit()
  })
  window.addEventListener("appinstalled", () => {
    deferred = null
    emit()
  })
}

export function useInstallPrompt() {
  const [, rerender] = useState(0)
  useEffect(() => {
    const fn = () => rerender((n) => n + 1)
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  }, [])

  return {
    canInstall: !!deferred,
    install: async () => {
      if (!deferred) return
      const event = deferred
      await event.prompt()
      await event.userChoice
      deferred = null
      emit()
    },
  }
}
