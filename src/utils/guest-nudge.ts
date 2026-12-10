"use client"

import { getAuthStatus } from "@/utils/session"

// "Create an account to keep this" prompt for guests. Saving something shows
// it at most once per visit, and "Maybe later" quiets it for a day.
export type NudgeReason = "todos" | "journal" | "music" | "lobby" | "manual"

const SHOWN_KEY = "lumora.guestNudge.shown"
const SNOOZE_KEY = "lumora.guestNudge.snoozedUntil"
const SNOOZE_MS = 24 * 60 * 60 * 1000

const listeners = new Set<(reason: NudgeReason) => void>()

export function subscribeGuestNudge(fn: (reason: NudgeReason) => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function isQuiet(): boolean {
  try {
    if (sessionStorage.getItem(SHOWN_KEY)) return true
    return Number(localStorage.getItem(SNOOZE_KEY) || 0) > Date.now()
  } catch {
    return false
  }
}

// Called after a guest saves something worth keeping.
export function nudgeGuest(reason: Exclude<NudgeReason, "manual" | "lobby">) {
  if (typeof window === "undefined" || getAuthStatus() === "authed" || isQuiet()) return
  try {
    sessionStorage.setItem(SHOWN_KEY, "1")
  } catch {
    // Without storage it may show again next visit; harmless.
  }
  // Let the saved item land on screen before the dialog covers it.
  window.setTimeout(() => listeners.forEach((fn) => fn(reason)), 900)
}

// Explicit opens (the Guest chip, a gated feature) ignore the quiet period.
export function openGuestNudge(reason: NudgeReason = "manual") {
  listeners.forEach((fn) => fn(reason))
}

export function snoozeGuestNudge() {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS))
  } catch {
    // Ignored.
  }
}
