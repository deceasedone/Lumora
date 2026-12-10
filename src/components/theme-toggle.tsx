"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Monitor, PaletteIcon } from "lucide-react"
import { useTheme } from "next-themes"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { themes, schemeForTheme, type Theme } from "@/styles/themes"
import { saveSettings } from "@/hooks/use-settings-sync"

// Renders four of the theme's tokens by scoping data-theme to the swatch itself.
export function ThemeSwatch({ theme }: { theme: Theme }) {
  return (
    <span
      data-theme={theme}
      aria-hidden
      className="flex h-5 w-9 shrink-0 overflow-hidden rounded-[3px] border border-[var(--border)]"
    >
      <span className="flex-1 bg-[var(--background)]" />
      <span className="flex-1 bg-[var(--card)]" />
      <span className="flex-1 bg-[var(--primary)]" />
      <span className="flex-1 bg-[var(--accent)]" />
    </span>
  )
}

// "system" isn't a stylesheet; it means whichever of light/dark the OS prefers.
const applied = (name: string) =>
  name === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : name

export function ThemeDropdown({
  className,
  label,
  trigger,
}: {
  className?: string
  label?: string
  trigger?: React.ReactNode
}) {
  const { setTheme, theme } = useTheme()
  const [previewTheme, setPreviewTheme] = useState<string | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const originalTheme = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (isOpen) {
      originalTheme.current = theme
    }
  }, [isOpen, theme])

  useEffect(() => {
    if (!isOpen) return
    const target = previewTheme ?? originalTheme.current
    if (!target) return
    document.documentElement.setAttribute("data-theme", applied(target))
    document.documentElement.dataset.scheme = schemeForTheme(applied(target))
  }, [previewTheme, isOpen])

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (!open) {
      if (previewTheme && originalTheme.current) {
        document.documentElement.setAttribute("data-theme", applied(originalTheme.current))
        document.documentElement.dataset.scheme = schemeForTheme(applied(originalTheme.current))
      }
      setPreviewTheme(null)
    }
  }

  const handleThemePreview = (themeName: string) => {
    setPreviewTheme(themeName)
  }

  const handleThemeSelect = (themeName: string) => {
    setTheme(themeName)
    setPreviewTheme(null)
    setIsOpen(false)
    void saveSettings({ theme: themeName })
  }

  const handleKeyDown = (event: React.KeyboardEvent, themeName: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      handleThemeSelect(themeName)
    }
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        {trigger ?? (
          <Button variant="ghost" size="icon" className={cn(className)}>
            <PaletteIcon absoluteStrokeWidth />
            {label?.trim() ? (
              <p className="text-muted-foreground">{label}</p>
            ) : null}
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="max-h-[70vh] w-72 overflow-y-auto p-1"
      >
        <DropdownMenuItem
          onClick={() => handleThemeSelect("system")}
          onMouseEnter={() => handleThemePreview("system")}
          onMouseLeave={() => setPreviewTheme(null)}
          onFocus={() => handleThemePreview("system")}
          onBlur={() => setPreviewTheme(null)}
          className={cn(
            "flex cursor-pointer items-center gap-2",
            theme === "system" && "bg-[var(--accent)] text-[var(--accent-foreground)]"
          )}
        >
          <span className="flex h-5 w-9 shrink-0 items-center justify-center rounded-[3px] border border-[var(--border)]">
            <Monitor className="h-3.5 w-3.5" aria-hidden />
          </span>
          <span className={cn("flex-1", theme === "system" && "font-semibold")}>Match system</span>
          {theme === "system" && <Check className="h-4 w-4 shrink-0" />}
        </DropdownMenuItem>
        {(["dark", "light"] as const).map((group) => (
          <div key={group}>
            <p className="px-2 pt-2 pb-1 text-[10px] font-semibold tracking-widest text-[var(--muted-foreground)] uppercase">
              {group}
            </p>
            {themes
              .filter((t) => schemeForTheme(t) === group)
              .map((t) => (
                <DropdownMenuItem
                  key={t}
                  onClick={() => handleThemeSelect(t)}
                  onMouseEnter={() => handleThemePreview(t)}
                  onMouseLeave={() => setPreviewTheme(null)}
                  onFocus={() => handleThemePreview(t)}
                  onBlur={() => setPreviewTheme(null)}
                  onKeyDown={(e) => handleKeyDown(e, t)}
                  className={cn(
                    "flex cursor-pointer items-center gap-2",
                    theme === t && "bg-[var(--accent)] text-[var(--accent-foreground)]"
                  )}
                >
                  <ThemeSwatch theme={t} />
                  <span className={cn("flex-1 capitalize", theme === t && "font-semibold")}>
                    {t.replace(/-/g, " ")}
                  </span>
                  {theme === t && <Check className="h-4 w-4 shrink-0" />}
                </DropdownMenuItem>
              ))}
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
