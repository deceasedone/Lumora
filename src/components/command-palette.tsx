"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAtom, useAtomValue, useSetAtom } from "jotai"
import { useTheme } from "next-themes"
import { Search } from "lucide-react"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useAuthStatus } from "@/components/require-auth"
import {
  commandPaletteOpenAtom,
  immersiveActionAtom,
  isMediaPlayingAtom,
  timerCommandAtom,
  timerStatusAtom,
  openAmbientDrawerAtom,
  openJournalAtom,
  openSpacesAtom,
  pendingSpaceAtom,
  showAbsoluteFocusAtom,
} from "@/context/data"
import { openSettingsAtom } from "@/context/settings"
import { SPACES } from "@/data/spaces"
import { saveSettings } from "@/hooks/use-settings-sync"
import { cn } from "@/lib/utils"
import { themes } from "@/styles/themes"
import { openGuestNudge } from "@/utils/guest-nudge"
import { useInstallPrompt } from "@/hooks/use-install-prompt"
import { signOut } from "@/utils/local-data"

type Command = {
  id: string
  group: "Go to" | "Actions" | "Spaces" | "Themes" | "Account"
  label: string
  hint?: string
  key?: string
  run: () => void
}

const themeLabel = (name: string) =>
  name
    .split("-")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ")

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

export function CommandPalette() {
  const router = useRouter()
  const pathname = usePathname() || "/"
  const status = useAuthStatus()
  const { setTheme } = useTheme()

  const [open, setOpen] = useAtom(commandPaletteOpenAtom)
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const [mod, setMod] = useState("Ctrl")
  const listRef = useRef<HTMLDivElement>(null)

  const setAmbientOpen = useSetAtom(openAmbientDrawerAtom)
  const setJournalOpen = useSetAtom(openJournalAtom)
  const setSettingsOpen = useSetAtom(openSettingsAtom)
  const setFocusMode = useSetAtom(showAbsoluteFocusAtom)
  const setSpacesOpen = useSetAtom(openSpacesAtom)
  const setPendingSpace = useSetAtom(pendingSpaceAtom)
  const [musicPlaying, setMusicPlaying] = useAtom(isMediaPlayingAtom)
  const sendImmersive = useSetAtom(immersiveActionAtom)
  const { canInstall, install } = useInstallPrompt()
  const timer = useAtomValue(timerStatusAtom)
  const sendTimer = useSetAtom(timerCommandAtom)

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setMod("⌘")
  }, [])

  const inImmersive = pathname === "/immersive"
  // The sound, journal and timer panels only exist on these two pages.
  const inWorkspace = pathname === "/dashboard" || inImmersive
  const inApp = pathname !== "/" && !pathname.startsWith("/auth")

  const commands = useMemo<Command[]>(() => {
    const go = (path: string) => () => router.push(path)
    const pages: Command[] = [
      { id: "dashboard", group: "Go to", label: "Dashboard", run: go("/dashboard") },
      {
        id: "immersive",
        group: "Go to",
        label: inImmersive ? "Leave immersive mode" : "Immersive mode",
        key: "i",
        run: go(inImmersive ? "/dashboard" : "/immersive"),
      },
      { id: "journal-page", group: "Go to", label: "Journal", run: go("/journal") },
      { id: "todo-page", group: "Go to", label: "Todos", run: go("/todo") },
      { id: "stats", group: "Go to", label: "Stats", run: go("/stats") },
      {
        id: "lobby",
        group: "Go to",
        label: "Lobby",
        run: status === "authed" ? go("/lobby") : () => openGuestNudge("lobby"),
      },
    ]
    const list = pages.filter((c) => !(c.id === "dashboard" && pathname === "/dashboard"))

    if (inWorkspace) {
      list.push(
        { id: "sounds", group: "Actions", label: "Ambient sounds", key: "s", run: () => setAmbientOpen(true) },
        { id: "write", group: "Actions", label: "Write a journal entry", key: "j", run: () => setJournalOpen(true) },
        { id: "timer", group: "Actions", label: "Timer and alerts", run: () => setSettingsOpen(true) }
      )
      if (inImmersive) {
        list.push(
          { id: "note", group: "Actions", label: "Add a sticky note", key: "n", run: () => sendImmersive({ type: "note", at: Date.now() }) },
          { id: "shuffle", group: "Actions", label: "Shuffle wallpaper", key: "w", run: () => sendImmersive({ type: "shuffle", at: Date.now() }) }
        )
      }
      if (!inImmersive) {
        list.push({ id: "focus", group: "Actions", label: "Focus mode", hint: "Hide everything but the clock", run: () => setFocusMode(true) })
      }
    }
    if (timer.running) {
      list.push(
        {
          id: "timer-toggle",
          group: "Actions",
          label: timer.paused ? "Resume the timer" : "Pause the timer",
          key: "p",
          run: () => sendTimer({ type: "toggle", at: Date.now() }),
        },
        { id: "timer-stop", group: "Actions", label: "Stop the timer", run: () => sendTimer({ type: "stop", at: Date.now() }) }
      )
    }
    if (canInstall) {
      list.push({
        id: "install",
        group: "Actions",
        label: "Install Lumora as an app",
        hint: "Its own window, no browser bars",
        run: () => void install(),
      })
    }
    list.push({
      id: "music",
      group: "Actions",
      label: musicPlaying ? "Pause music" : "Play music",
      hint: "Keeps playing as you move between pages",
      key: "m",
      run: () => setMusicPlaying(!musicPlaying),
    })
    list.push({
      id: "fullscreen",
      group: "Actions",
      label: "Toggle fullscreen",
      key: "f",
      run: () => {
        if (document.fullscreenElement) void document.exitFullscreen()
        else void document.documentElement.requestFullscreen?.()
      },
    })

    list.push({
      id: "spaces",
      group: "Spaces",
      label: "Browse spaces",
      run: () => {
        setSpacesOpen(true)
        if (!inImmersive) router.push("/immersive")
      },
    })
    for (const space of SPACES) {
      list.push({
        id: `space-${space.id}`,
        group: "Spaces",
        label: space.name,
        hint: space.description,
        run: () => {
          setPendingSpace(space.id)
          if (!inImmersive) router.push("/immersive")
        },
      })
    }

    list.push({
      id: "theme-system",
      group: "Themes",
      label: "Match system",
      hint: "Light or dark, following your device",
      run: () => {
        setTheme("system")
        void saveSettings({ theme: "system" })
      },
    })
    for (const theme of themes) {
      list.push({
        id: `theme-${theme}`,
        group: "Themes",
        label: themeLabel(theme),
        run: () => {
          setTheme(theme)
          void saveSettings({ theme })
        },
      })
    }

    if (status === "authed") {
      list.push({ id: "sign-out", group: "Account", label: "Sign out", run: () => void signOut() })
    } else {
      const next = encodeURIComponent(inApp ? pathname : "/dashboard")
      list.push(
        { id: "sign-up", group: "Account", label: "Create an account", run: go(`/auth?mode=signup&next=${next}`) },
        { id: "sign-in", group: "Account", label: "Sign in", run: go(`/auth?next=${next}`) }
      )
    }
    return list
  }, [router, pathname, status, inImmersive, inWorkspace, inApp, setAmbientOpen, setJournalOpen, setSettingsOpen, setFocusMode, setSpacesOpen, setPendingSpace, setTheme, musicPlaying, setMusicPlaying, sendImmersive, canInstall, install, timer.running, timer.paused, sendTimer])

  // Every word typed must appear; themes stay out of the way until searched for.
  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return commands.filter((c) => c.group !== "Themes")
    const q = query.toLowerCase().trim()
    return commands
      .filter((c) => {
        const hay = `${c.group} ${c.label} ${c.hint ?? ""}`.toLowerCase()
        return words.every((w) => hay.includes(w))
      })
      .sort((a, b) => Number(b.label.toLowerCase().startsWith(q)) - Number(a.label.toLowerCase().startsWith(q)))
  }, [commands, query])

  useEffect(() => setActive(0), [query, open])

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" })
  }, [active])

  const run = (cmd: Command) => {
    setOpen(false)
    setQuery("")
    // Let the palette close first so the next dialog can take focus.
    window.setTimeout(cmd.run, 0)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((o) => !o)
        return
      }
      if (!inApp || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || e.repeat) return
      if (isTyping(e.target) || document.querySelector('[role="dialog"], [role="menu"]')) return

      if (e.key === "?") {
        e.preventDefault()
        setOpen(true)
        return
      }
      const cmd = commands.find((c) => c.key === e.key.toLowerCase())
      if (cmd) {
        e.preventDefault()
        cmd.run()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [commands, inApp, setOpen])

  const groups = results.reduce<{ name: string; items: { cmd: Command; index: number }[] }[]>((acc, cmd, index) => {
    const group = acc.find((g) => g.name === cmd.group)
    if (group) group.items.push({ cmd, index })
    else acc.push({ name: cmd.group, items: [{ cmd, index }] })
    return acc
  }, [])

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery("")
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="top-[14%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <DialogDescription className="sr-only">Search pages, actions, spaces and themes.</DialogDescription>
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-4">
          <Search className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault()
                setActive((i) => Math.min(i + 1, results.length - 1))
              } else if (e.key === "ArrowUp") {
                e.preventDefault()
                setActive((i) => Math.max(i - 1, 0))
              } else if (e.key === "Enter" && results[active]) {
                e.preventDefault()
                run(results[active])
              }
            }}
            placeholder="Search pages, actions, spaces and themes"
            role="combobox"
            aria-expanded
            aria-controls="command-list"
            aria-activedescendant={results[active] ? `command-${results[active].id}` : undefined}
            className="h-12 min-w-0 flex-1 bg-transparent text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted-foreground)]"
          />
        </div>

        <div id="command-list" ref={listRef} role="listbox" data-lenis-prevent className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-[var(--muted-foreground)]">
              Nothing matches “{query}”. Try a page, a sound, a space or a theme name.
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.name} role="group" aria-label={group.name} className="pb-1">
                <p className="px-3 pt-2 pb-1 text-xs font-medium text-[var(--muted-foreground)]">{group.name}</p>
                {group.items.map(({ cmd, index }) => (
                  <div
                    key={cmd.id}
                    id={`command-${cmd.id}`}
                    data-index={index}
                    role="option"
                    aria-selected={index === active}
                    onMouseMove={() => setActive(index)}
                    onClick={() => run(cmd)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm text-[var(--foreground)]",
                      index === active && "bg-[var(--accent)] text-[var(--accent-foreground)]"
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {cmd.label}
                      {cmd.hint && <span className="ml-2 text-xs text-[var(--muted-foreground)]">{cmd.hint}</span>}
                    </span>
                    {cmd.key && (
                      <kbd className="rounded border border-[var(--border)] px-1.5 font-mono text-[11px] text-[var(--muted-foreground)] uppercase">
                        {cmd.key}
                      </kbd>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        <p className="border-t border-[var(--border)] px-4 py-2 text-xs text-[var(--muted-foreground)]">
          Use ↑ ↓ and Enter. Press {mod} K anywhere to open this, or ? on any app page.
        </p>
      </DialogContent>
    </Dialog>
  )
}
