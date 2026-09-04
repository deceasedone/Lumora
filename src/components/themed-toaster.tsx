"use client"

import { useTheme } from "next-themes"
import { Toaster } from "sonner"

import { schemeForTheme } from "@/styles/themes"

export function ThemedToaster() {
  const { theme, resolvedTheme } = useTheme()
  return (
    <Toaster
      richColors
      closeButton
      theme={schemeForTheme(resolvedTheme ?? theme)}
      toastOptions={{
        style: {
          background: "var(--popover)",
          color: "var(--popover-foreground)",
          border: "1px solid var(--border)",
        },
      }}
    />
  )
}
