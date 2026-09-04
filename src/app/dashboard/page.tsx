"use client"

import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import { useAtom } from "jotai"
import { BarChart3, BookText, Focus, Volume2, Settings, Palette, SlidersHorizontal, User, Users } from "lucide-react"

// Import UI components for popups and dropdowns
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

// Import application components and atoms
import { AudioManager } from "@/components/beats" // <-- We need to render this component for it to work
import { Journal } from "@/components/journal"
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
} from "@/context/data"
import { BottomHeader } from "@/components/bottom-header"
import { RequireAuth } from "@/components/require-auth"
import { ThemeDropdown } from "@/components/theme-toggle"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { SettingsSheet } from "@/components/settings-sheet"
import { TimerTitle } from "@/components/timer-title"
import { openSettingsAtom } from "@/context/settings"
import { toast } from "sonner"

// Import IDB utilities for settings dropdown
import { clearStoreByName, IDB_STORES, STORES } from "@/utils/idb.util"
import { logout } from "@/utils/api";

import "@/styles/themes.css"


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
  return (
    <GradientNavButton title="Lobby" gradientFrom="#4FACFE" gradientTo="#00F2FE" onClick={() => router.push("/lobby")}>
      <Users className="h-4 w-4" />
    </GradientNavButton>
  )
}

// User Settings Button (replicates the DropdownMenu from overlay.tsx)
function GradientUserSettingNavButton() {
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [pendingClear, setPendingClear] = useState<"video" | "everything" | null>(null)
  const [settingsOpen, setSettingsOpen] = useAtom(openSettingsAtom)

  const storeClearHandler = async (name: IDB_STORES) => {
    try {
      await clearStoreByName(name)
      toast.success(`Cleared ${name} data`)
    } catch {
      toast.error(`Couldn't clear ${name} data`)
    }
  }

  const handleClearEverything = async () => {
    await Promise.all(STORES.map((store) => clearStoreByName(store)))
    toast.success("Local data cleared. Reloading…")
    setTimeout(() => window.location.reload(), 800)
  }

  const router = useRouter();
  const handleLogout = async () => {
    await logout();
    router.push("/auth");
  };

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
          <DropdownMenuItem onSelect={() => setIsProfileOpen(true)}>
            <User className="mr-2 h-4 w-4" />
            <span>Profile</span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
            <SlidersHorizontal className="mr-2 h-4 w-4" />
            <span>Timer &amp; alerts</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setPendingClear("video")}>Clear Video List</DropdownMenuItem>
          <DropdownMenuItem className="text-[var(--destructive)]" onSelect={() => setPendingClear("everything")}>Clear Everything</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-[var(--destructive)]" onClick={handleLogout}>Logout</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={pendingClear !== null}
        onOpenChange={(open) => !open && setPendingClear(null)}
        title={pendingClear === "everything" ? "Clear all local data?" : "Clear your video list?"}
        description={
          pendingClear === "everything"
            ? "Removes your saved videos, focus history, daily goal and local settings from this browser. Tasks and journal entries stay on your account."
            : "Removes every video you've added to the playlist on this device."
        }
        confirmLabel={pendingClear === "everything" ? "Clear everything" : "Clear list"}
        destructive
        onConfirm={async () => {
          if (pendingClear === "everything") await handleClearEverything()
          else await storeClearHandler("video")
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
      <Label htmlFor="immersive-mode" className="text-sm font-medium underline decoration-orange-500 decoration-2 underline-offset-4">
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
      <Journal />
      <AudioManager />
      <SettingsSheet />

      <div className="flex h-screen flex-col overflow-hidden lg:overflow-hidden">
        <nav className="flex h-16 shrink-0 items-center border-b border-[var(--border)] bg-[var(--card)] px-6">
          <LumoraLogo />
          <h1 className="grow text-xl font-semibold text-[var(--card-foreground)]">LUMORA</h1>

          <div className="ml-auto hidden items-center gap-x-4 lg:flex">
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
        <main className="grid flex-1 grid-cols-12 gap-4 overflow-y-auto bg-[var(--background)] p-4 lg:min-h-0 lg:overflow-hidden">
          <div className="col-span-12 flex flex-col gap-4 lg:col-span-8 lg:min-h-0">
            <div className="h-96 shrink-0 overflow-hidden rounded-[var(--radius)] border-2 border-dashed border-[var(--border)] bg-[var(--card)] p-4 lg:h-auto lg:min-h-0 lg:flex-1">
              <div className="h-full overflow-hidden">
                <Player />
              </div>
            </div>
            <div className="shrink-0 rounded-[var(--radius)] border-2 border-dashed border-[var(--border)] bg-[var(--card)] p-4">
              <BottomHeader />
            </div>
          </div>

          <div className="col-span-12 flex flex-col gap-4 lg:col-span-4 lg:overflow-hidden">
            <div className="min-h-96 shrink-0 overflow-hidden rounded-[var(--radius)] border-2 border-dashed border-[var(--border)] bg-[var(--card)] p-4 lg:min-h-0 lg:flex-1">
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
    <RequireAuth>
      <DashboardPage />
    </RequireAuth>
  )
}
