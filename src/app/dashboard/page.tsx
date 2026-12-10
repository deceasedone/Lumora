"use client"

import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import { useAtom } from "jotai"
import { BarChart3, BookText, Command, Download, Focus, LogIn, Volume2, Settings, Palette, SlidersHorizontal, User, UserPlus, Users } from "lucide-react"

// Import UI components for popups and dropdowns
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

// Import application components and atoms
import { AudioManager } from "@/components/beats" // <-- We need to render this component for it to work
import { LazyJournal } from "@/components/journal-lazy"
import { AbsoluteFocusOverlay, MobileNavbar } from "@/components/overlay" // <-- Assuming UserSettings can be a standalone content component
import { ProfilePopup } from "@/components/profile-popup"
import { Player } from "@/components/player"
import { Stopwatch } from "@/components/stopwatch"
import { Todo } from "@/components/todo"
import { Label } from "@/components/ui/label"
import { LumoraLogo } from "@/components/lumora"
import { GradientNavButton} from "@/components/ui/gradient-nav-button"
import { GradientNavWrapper } from "@/components/ui/gradient-nav-wrapper"

// Import all necessary Jotai atomsf
import { 
  openJournalAtom, 
  showAbsoluteFocusAtom,
  openAmbientDrawerAtom,
  commandPaletteOpenAtom,
} from "@/context/data"
import { BottomHeader } from "@/components/bottom-header"
import { AllowGuest, useAuthStatus } from "@/components/require-auth"
import { GuestChip } from "@/components/guest-nudge"
import { openGuestNudge } from "@/utils/guest-nudge"
import { useInstallPrompt } from "@/hooks/use-install-prompt"
import { ThemeDropdown } from "@/components/theme-toggle"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { SettingsSheet } from "@/components/settings-sheet"
import { TimerTitle } from "@/components/timer-title"
import { openSettingsAtom } from "@/context/settings"
import { toast } from "sonner"

// Import IDB utilities for settings dropdown
import { signOut, wipeLocalData } from "@/utils/local-data"
import { usePlaylist } from "@/hooks/use-playlist"



// --- HELPER COMPONENTS WITH GRADIENT STYLE AND CORRECT LOGIC ---

// Motivation Button (shows a toast)


// Absolute Focus Button (replicates logic from overlay.tsx)
function GradientAbsoluteFocusButton() {
  const [isFocusMode, setIsFocusMode] = useAtom(showAbsoluteFocusAtom)

  const handleFullscreenToggle = useCallback(async (enter: boolean) => {
    try {
      if (enter && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (!enter && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch (error) {
      console.error("Fullscreen API error:", error)
    }
  }, []);
  
  const toggleFocusMode = useCallback(async () => {
    const newFocusMode = !isFocusMode;
    await handleFullscreenToggle(newFocusMode);
    setIsFocusMode(newFocusMode);
  }, [isFocusMode, handleFullscreenToggle, setIsFocusMode]);

  return (
    <GradientNavButton title="Focus" gradientFrom="#80FF72" gradientTo="#7EE8FA" active={isFocusMode} onClick={toggleFocusMode}>
      <Focus className="h-4 w-4" />
    </GradientNavButton>
  )
}

// Audio Manager Button (controlled by a global atom)
function GradientAudioManagerButton() {
  const [drawerOpen, setDrawerOpen] = useAtom(openAmbientDrawerAtom)
  return (
    <GradientNavButton title="Audio" gradientFrom="#ffa9c6" gradientTo="#f434e2" active={drawerOpen} onClick={() => setDrawerOpen(true)}>
      <Volume2 className="h-4 w-4" />
    </GradientNavButton>
  )
}

// Journal Button (You already did this one perfectly!)
function JournalNavButton() {
  const [journalOpen, setJournalOpen] = useAtom(openJournalAtom)
  return (
    <GradientNavButton title="Journal" gradientFrom="#FF9966" gradientTo="#FF5E62" active={journalOpen} onClick={() => setJournalOpen(true)}>
      <BookText className="h-4 w-4" />
    </GradientNavButton>
  )
}

function GradientStatsButton() {
  const router = useRouter()
  return (
    <GradientNavButton title="Stats" gradientFrom="#F7971E" gradientTo="#FFD200" onClick={() => router.push("/stats")}>
      <BarChart3 className="h-4 w-4" />
    </GradientNavButton>
  )
}

// Lobby Button (moved here from the bottom-header row)
function GradientLobbyButton() {
  const router = useRouter()
  const status = useAuthStatus()
  return (
    <GradientNavButton
      title="Lobby"
      gradientFrom="#4FACFE"
      gradientTo="#00F2FE"
      onClick={() => (status === "anon" ? openGuestNudge("lobby") : router.push("/lobby"))}
    >
      <Users className="h-4 w-4" />
    </GradientNavButton>
  )
}

// User Settings Button (replicates the DropdownMenu from overlay.tsx)
function GradientUserSettingNavButton() {
  const router = useRouter()
  const isGuest = useAuthStatus() === "anon"
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [pendingClear, setPendingClear] = useState<"video" | "device" | null>(null)
  const [settingsOpen, setSettingsOpen] = useAtom(openSettingsAtom)
  const [, setPaletteOpen] = useAtom(commandPaletteOpenAtom)
  const { canInstall, install } = useInstallPrompt()
  const { clearPlaylist } = usePlaylist()

  const handleClearPlaylist = async () => {
    await clearPlaylist()
    toast.success("Playlist cleared")
  }

  // Everything personal now syncs, so this only drops the browser's cache;
  // the reload pulls it straight back from the account.
  const handleResetDevice = async () => {
    await wipeLocalData()
    toast.success(isGuest ? "Everything in this browser was deleted." : "Cache cleared. Reloading from your account…")
    setTimeout(() => window.location.reload(), 800)
  }

  return (
    <>
      <ProfilePopup
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <GradientNavButton title="Settings" gradientFrom="#FFD700" gradientTo="#FFA500" active={settingsOpen || isProfileOpen}>
            <Settings className="h-4 w-4" />
          </GradientNavButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 bg-[var(--card)] text-[var(--card-foreground)] border-[var(--border)]">
          {isGuest ? (
            <>
              <DropdownMenuItem onSelect={() => router.push("/auth?mode=signup&next=/dashboard")}>
                <UserPlus className="mr-2 h-4 w-4" />
                <span>Create account</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push("/auth?next=/dashboard")}>
                <LogIn className="mr-2 h-4 w-4" />
                <span>Sign in</span>
              </DropdownMenuItem>
            </>
          ) : (
            <DropdownMenuItem onSelect={() => setIsProfileOpen(true)}>
              <User className="mr-2 h-4 w-4" />
              <span>Profile</span>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
            <SlidersHorizontal className="mr-2 h-4 w-4" />
            <span>Timer &amp; alerts</span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setPaletteOpen(true)}>
            <Command className="mr-2 h-4 w-4" />
            <span>Commands and shortcuts</span>
            <kbd className="ml-auto text-xs text-[var(--muted-foreground)]">Ctrl K</kbd>
          </DropdownMenuItem>
          {canInstall && (
            <DropdownMenuItem onSelect={() => void install()}>
              <Download className="mr-2 h-4 w-4" />
              <span>Install as an app</span>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setPendingClear("video")}>Clear playlist</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setPendingClear("device")}>
            {isGuest ? "Delete browser data" : "Reset this device"}
          </DropdownMenuItem>
          {!isGuest && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-[var(--destructive)]" onClick={() => void signOut()}>Sign out</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={pendingClear !== null}
        onOpenChange={(open) => !open && setPendingClear(null)}
        title={
          pendingClear === "device"
            ? isGuest ? "Delete everything in this browser?" : "Reset this device?"
            : "Clear your playlist?"
        }
        description={
          pendingClear === "device"
            ? isGuest
              ? "Deletes your tasks, journal entries, playlist, focus history and settings from this browser. You're a guest, so there's no other copy — this can't be undone."
              : "Clears this browser's cached settings, playlist and focus history, then reloads them from your account. Nothing on your account is deleted."
            : isGuest
              ? "Removes every video from your playlist. The built-in lofi channels come back when it's empty."
              : "Removes every video from your playlist on all your devices. The built-in lofi channels come back when it's empty."
        }
        confirmLabel={pendingClear === "device" ? (isGuest ? "Delete" : "Reset") : "Clear playlist"}
        destructive={pendingClear === "video" || isGuest}
        onConfirm={async () => {
          if (pendingClear === "device") await handleResetDevice()
          else await handleClearPlaylist()
          setPendingClear(null)
        }}
      />
    </>
  )
}

function GradientThemeDropdown() {
  return (
    <ThemeDropdown
      trigger={
        <GradientNavButton title="Theme" gradientFrom="#9333EA" gradientTo="#C084FC">
          <Palette className="h-4 w-4" />
        </GradientNavButton>
      }
    />
  )
}

// Import the MinimalToggle component at the top of the file with other imports
import { MinimalToggle } from "@/components/ui/toggle"


// Immersive Mode Switch with MinimalToggle
function ImmersiveModeSwitch() {
  const router = useRouter()
  return (
    <div className="flex items-center gap-2">
      <MinimalToggle
        id="immersive-mode"
        className="scale-75"
        onChange={(e) => {
          if (e.target.checked) {
            router.push("/immersive")
          }
        }}
      />
      <Label htmlFor="immersive-mode" className="text-sm font-medium underline decoration-[var(--primary)] decoration-2 underline-offset-4">
        Immersive
      </Label>
    </div>
  )
}


// --- MAIN DASHBOARD PAGE ---
function DashboardPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] font-[family-name:var(--font-geist-sans)]">
      {/* These components are controlled by atoms and can be placed at the top level */}
      
      <TimerTitle />
      <AbsoluteFocusOverlay />
      <LazyJournal />
      <AudioManager />
      <SettingsSheet />

      <div className="flex h-screen flex-col overflow-hidden lg:overflow-hidden">
        <nav className="flex h-16 shrink-0 items-center border-b border-[var(--border)] bg-[var(--card)] px-6">
          <LumoraLogo />
          <h1 className="text-xl font-semibold text-[var(--card-foreground)]">LUMORA</h1>
          <GuestChip className="ml-3" />
          <div className="grow" />

          <div className="ml-auto hidden items-center gap-x-2 md:flex lg:gap-x-4">
            <GradientNavWrapper>
              {/* Use all the new, functional gradient components */}
              <ImmersiveModeSwitch />
              <GradientAbsoluteFocusButton />
              <GradientAudioManagerButton />
              <JournalNavButton />
              <GradientStatsButton />
              <GradientLobbyButton />
              <GradientUserSettingNavButton />
              <GradientThemeDropdown />
            </GradientNavWrapper>
          </div>

          <MobileNavbar />
        </nav>

        {/* Main Content Grid (No changes here) */}
        <main className="grid flex-1 grid-cols-12 gap-4 overflow-y-auto bg-[var(--background)] p-4 md:min-h-0 md:overflow-hidden">
          <div className="col-span-12 flex flex-col gap-4 md:col-span-7 md:min-h-0 lg:col-span-8">
            <div className="h-96 shrink-0 overflow-hidden rounded-[var(--radius)] border-2 border-dashed border-[var(--border)] bg-[var(--card)] p-4 md:h-auto md:min-h-0 md:flex-1">
              <div className="h-full overflow-hidden">
                <Player />
              </div>
            </div>
            <div className="shrink-0 rounded-[var(--radius)] border-2 border-dashed border-[var(--border)] bg-[var(--card)] p-4">
              <BottomHeader />
            </div>
          </div>

          <div className="col-span-12 flex flex-col gap-4 md:col-span-5 md:overflow-hidden lg:col-span-4">
            <div className="min-h-96 shrink-0 overflow-hidden rounded-[var(--radius)] border-2 border-dashed border-[var(--border)] bg-[var(--card)] p-4 md:min-h-0 md:flex-1">
              <div className="h-full overflow-hidden px-2">
                <Todo />
              </div>
            </div>
            <div className="shrink-0 rounded-[var(--radius)] border-2 border-dashed border-[var(--border)] bg-[var(--card)] p-2">
              <div className="overflow-hidden">
                <Stopwatch />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

export default function DashboardPageRoute() {
  return (
    <AllowGuest>
      <DashboardPage />
    </AllowGuest>
  )
}
