"use client"

import { useEffect, useState } from "react"
import { Eye, EyeOff, LogOut, MonitorSmartphone } from "lucide-react"
import { toast } from "sonner"

import { Button } from "./ui/button"
import { ConfirmDialog } from "./ui/confirm-dialog"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { changePassword, getMe, updateProfile, USER_DATA_KEY } from "@/utils/api"
import { signOut } from "@/utils/local-data"
import { updateCurrentUser } from "@/utils/session"

type ProfilePopupProps = {
  isOpen: boolean
  onClose: () => void
}

type Profile = { name: string; email: string; created_at?: string }

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?"

export function ProfilePopup({ isOpen, onClose }: ProfilePopupProps) {
  const [user, setUser] = useState<Profile | null>(null)
  const [name, setName] = useState("")
  const [savingName, setSavingName] = useState(false)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [showPasswords, setShowPasswords] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  const [confirmEverywhere, setConfirmEverywhere] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false

    try {
      const cached = localStorage.getItem(USER_DATA_KEY)
      if (cached) {
        const parsed = JSON.parse(cached) as Profile
        setUser(parsed)
        setName(parsed.name)
      }
    } catch {
      // A corrupt cache just means we wait for the fetch.
    }

    ;(async () => {
      try {
        const fresh = (await getMe()) as unknown as Profile
        if (cancelled) return
        setUser(fresh)
        setName(fresh.name)
      } catch (error) {
        console.error("Failed to load profile:", error)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isOpen])

  const nameChanged = !!user && name.trim().length > 0 && name.trim() !== user.name

  const handleSaveName = async () => {
    if (!nameChanged) return
    setSavingName(true)
    try {
      const updated = (await updateProfile(name.trim())) as unknown as Profile
      setUser(updated)
      updateCurrentUser({ name: updated.name })
      toast.success("Name updated")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update your name.")
    } finally {
      setSavingName(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      toast.error("Your new password needs at least 8 characters.")
      return
    }
    setSavingPassword(true)
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword("")
      setNewPassword("")
      toast.success("Password updated. Your other devices were signed out.")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't change your password.")
    } finally {
      setSavingPassword(false)
    }
  }

  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : null

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Account</DialogTitle>
            <DialogDescription>Your profile, password and signed-in devices.</DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-4 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--muted)]/40 p-4">
            <div
              aria-hidden
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-lg font-semibold text-[var(--primary-foreground)]"
            >
              {user ? initials(user.name) : ""}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold">{user?.name ?? "Loading…"}</p>
              <p className="truncate text-sm text-[var(--muted-foreground)]">{user?.email ?? ""}</p>
              {memberSince && (
                <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">Member since {memberSince}</p>
              )}
            </div>
          </div>

          <section className="flex flex-col gap-2">
            <Label htmlFor="account-name">Display name</Label>
            <div className="flex gap-2">
              <Input
                id="account-name"
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void handleSaveName()}
              />
              <Button onClick={handleSaveName} disabled={!nameChanged || savingName} className="shrink-0">
                {savingName ? "Saving…" : "Save"}
              </Button>
            </div>
          </section>

          <form onSubmit={handleChangePassword} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="current-password">Change password</Label>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="flex items-center gap-1 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showPasswords ? "Hide" : "Show"}
              </button>
            </div>
            <Input
              id="current-password"
              type={showPasswords ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              type={showPasswords ? "text" : "password"}
              autoComplete="new-password"
              placeholder="New password (8+ characters)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Button
              type="submit"
              variant="outline"
              disabled={!currentPassword || !newPassword || savingPassword}
            >
              {savingPassword ? "Updating…" : "Update password"}
            </Button>
          </form>

          <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-4 sm:flex-row">
            <Button variant="outline" className="flex-1 gap-2" onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
            <Button
              variant="ghost"
              className="flex-1 gap-2 text-[var(--destructive)]"
              onClick={() => setConfirmEverywhere(true)}
            >
              <MonitorSmartphone className="h-4 w-4" />
              Sign out everywhere
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmEverywhere}
        onOpenChange={setConfirmEverywhere}
        title="Sign out on every device?"
        description="Ends your session in every browser and app you're signed into, including this one."
        confirmLabel="Sign out everywhere"
        destructive
        onConfirm={() => signOut({ everywhere: true })}
      />
    </>
  )
}
