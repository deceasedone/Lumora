"use client"

import { useEffect } from "react"
import { useTheme } from "next-themes"

import { schemeForTheme } from "@/styles/themes"

// Stamps data-scheme on <html> so the `dark:` variant and color-scheme resolve.
export function ThemeScheme() {
  const { theme, resolvedTheme } = useTheme()

  useEffect(() => {
    const active = resolvedTheme ?? theme
    if (!active) return
    document.documentElement.dataset.scheme = schemeForTheme(active)
  }, [theme, resolvedTheme])

  return null
}
