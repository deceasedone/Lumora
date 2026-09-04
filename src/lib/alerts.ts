"use client"

// A short chime synthesised on the fly — no asset to ship, no network to wait on.
let ctx: AudioContext | null = null

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) ctx = new Ctor()
  return ctx
}

export function playChime(kind: "focus" | "break" = "focus") {
  const ac = audioContext()
  if (!ac) return
  // Browsers suspend the context until a gesture; a running timer implies one.
  if (ac.state === "suspended") void ac.resume()

  const notes = kind === "focus" ? [523.25, 659.25, 783.99] : [783.99, 659.25, 523.25]
  const now = ac.currentTime

  notes.forEach((freq, i) => {
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = "sine"
    osc.frequency.value = freq
    const start = now + i * 0.16
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.22, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5)
    osc.connect(gain).connect(ac.destination)
    osc.start(start)
    osc.stop(start + 0.55)
  })
}

export function canNotify(): boolean {
  return typeof window !== "undefined" && "Notification" in window
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!canNotify()) return "denied"
  if (Notification.permission !== "default") return Notification.permission
  try {
    return await Notification.requestPermission()
  } catch {
    return "denied"
  }
}

export function notify(title: string, body: string) {
  if (!canNotify() || Notification.permission !== "granted") return
  try {
    const n = new Notification(title, { body, icon: "/android-chrome-192x192.png", tag: "lumora-timer" })
    n.onclick = () => {
      window.focus()
      n.close()
    }
  } catch {
    // Some browsers throw on construction outside a service worker; the toast still fires.
  }
}
