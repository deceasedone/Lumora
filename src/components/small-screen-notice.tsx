"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { Monitor } from "lucide-react"

import { Button } from "@/components/ui/button"

const OK_KEY = "lumora.smallScreenOk"

// Lumora is built for a desktop or a second monitor. On a phone-sized screen,
// say so once instead of quietly showing a cramped layout.
export function SmallScreenNotice() {
  const pathname = usePathname() || "/"
  const [show, setShow] = useState(false)
  const inApp = pathname !== "/" && !pathname.startsWith("/auth")

  useEffect(() => {
    if (!inApp) return
    let dismissed = false
    try {
      dismissed = localStorage.getItem(OK_KEY) === "1"
    } catch {
      // Storage blocked: show it, it's harmless.
    }
    if (dismissed) return
    const mq = window.matchMedia("(max-width: 767px)")
    const update = () => setShow(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [inApp])

  if (!show || !inApp) return null

  const dismiss = () => {
    try {
      localStorage.setItem(OK_KEY, "1")
    } catch {
      // Not remembered; it'll ask again next visit.
    }
    setShow(false)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="small-screen-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--background)]/95 p-6 backdrop-blur-sm"
    >
      <div className="max-w-sm text-center">
        <Monitor className="mx-auto mb-4 h-10 w-10 text-[var(--primary)]" aria-hidden />
        <h2 id="small-screen-title" className="text-xl font-semibold text-[var(--foreground)]">
          Lumora is made for a bigger screen
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[var(--muted-foreground)]">
          It&rsquo;s built for a desktop or a second monitor, where the timer, music and notes sit side by side. You can
          keep going here, but things will feel cramped.
        </p>
        <Button className="mt-6 w-full" onClick={dismiss}>
          Continue anyway
        </Button>
      </div>
    </div>
  )
}
