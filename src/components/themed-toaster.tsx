"use client"

import type { CSSProperties } from "react"
import { useTheme } from "next-themes"
import { Toaster } from "sonner"

import { schemeForTheme } from "@/styles/themes"

export function ThemedToaster() {
  const { theme, resolvedTheme } = useTheme()
  return (
    <Toaster
      richColors
      closeButton
      // Stack above the floating music player when it's showing.
      offset={{ bottom: "calc(24px + var(--mini-player-space, 0px))" }}
      mobileOffset={{ bottom: "calc(16px + var(--mini-player-space, 0px))" }}
      theme={schemeForTheme(resolvedTheme ?? theme)}
      // Sonner reads these; status toasts get a tint of the theme's own colour.
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--success-bg": "color-mix(in oklch, var(--success) 14%, var(--popover))",
          "--success-border": "color-mix(in oklch, var(--success) 45%, var(--popover))",
          "--success-text": "var(--popover-foreground)",
          "--error-bg": "color-mix(in oklch, var(--destructive) 14%, var(--popover))",
          "--error-border": "color-mix(in oklch, var(--destructive) 45%, var(--popover))",
          "--error-text": "var(--popover-foreground)",
          "--warning-bg": "color-mix(in oklch, var(--warning) 14%, var(--popover))",
          "--warning-border": "color-mix(in oklch, var(--warning) 45%, var(--popover))",
          "--warning-text": "var(--popover-foreground)",
          "--info-bg": "color-mix(in oklch, var(--info) 14%, var(--popover))",
          "--info-border": "color-mix(in oklch, var(--info) 45%, var(--popover))",
          "--info-text": "var(--popover-foreground)",
        } as CSSProperties
      }
    />
  )
}
