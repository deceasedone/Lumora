"use client"

import { ReactNode, useEffect, useState } from "react"
import { MotionConfig } from "framer-motion"
import { JotaiInitializer } from "@/context/initializer"
import { Provider as JotaiProvider } from "jotai"
import { ReactLenis } from "lenis/react"
import { ThemeProvider } from "@/components/theme-provider"
import { ThemeScheme } from "@/components/theme-scheme"
import { ShimejiProvider } from "@/components/shimeji/ShimejiSpec"
import { GuestNudgeDialog } from "@/components/guest-nudge"
import { CommandPalette } from "@/components/command-palette"
import { PersistentPlayer } from "@/components/player"
import { SmallScreenNotice } from "@/components/small-screen-notice"

// Smooth scrolling is motion too; skip it when the OS asks for less.
function SmoothScroll() {
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setEnabled(!mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [])
  return enabled ? <ReactLenis root /> : null
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <JotaiProvider>
      <MotionConfig reducedMotion="user">
        <ThemeProvider attribute="data-theme" defaultTheme="dark">
          <SmoothScroll />
          <ThemeScheme />
          <JotaiInitializer />
          <GuestNudgeDialog />
          <CommandPalette />
          <PersistentPlayer />
          <SmallScreenNotice />
          <ShimejiProvider
            specsUrl="/specs/shimeji-specs.json"
            sheetOverrides={{
              "vocaloid-hatsune-miku": "/sprites/miku.png",
              "vocaloid-ia": "/sprites/ia.png",
            }}
          >
            {children}
          </ShimejiProvider>
        </ThemeProvider>
      </MotionConfig>
    </JotaiProvider>
  )
}
