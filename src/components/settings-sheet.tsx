"use client"

import { useState } from "react"
import { useAtom } from "jotai"
import { BellIcon, TimerIcon, VolumeIcon } from "lucide-react"
import { toast } from "sonner"

import { dailyGoalAtom, PomodoroDurationsAtom } from "@/context/data"
import {
  DEFAULT_POMODORO,
  notificationSettingsAtom,
  ONE_HOUR,
  ONE_MINUTE,
  openSettingsAtom,
} from "@/context/settings"
import { canNotify, playChime, requestNotificationPermission } from "@/lib/alerts"
import { saveSettings } from "@/hooks/use-settings-sync"
import { setDailyGoalIDB } from "@/utils/idb.util"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

function NumberField({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  onChange,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix: string
  onChange: (v: number) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Label htmlFor={id} className="text-sm font-normal">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const n = Number(e.target.value)
            if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, n)))
          }}
          className="h-9 w-20 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--input)] px-2 text-right text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        />
        <span className="w-12 text-xs text-[var(--muted-foreground)]">{suffix}</span>
      </div>
    </div>
  )
}

export function SettingsSheet() {
  const [isOpen, setIsOpen] = useAtom(openSettingsAtom)
  const [pomodoro, setPomodoro] = useAtom(PomodoroDurationsAtom)
  const [notifications, setNotifications] = useAtom(notificationSettingsAtom)
  const [goal, setGoal] = useAtom(dailyGoalAtom)
  const [saving, setSaving] = useState(false)

  const patch = (next: Partial<typeof pomodoro>) => setPomodoro({ ...pomodoro, ...next })

  const handleDesktopToggle = async (enabled: boolean) => {
    if (!enabled) {
      setNotifications({ ...notifications, desktop: false })
      return
    }
    const permission = await requestNotificationPermission()
    if (permission !== "granted") {
      toast.error("Your browser blocked notifications. Enable them in site settings to turn this on.")
      setNotifications({ ...notifications, desktop: false })
      return
    }
    setNotifications({ ...notifications, desktop: true })
  }

  const handleSave = async () => {
    setSaving(true)
    await setDailyGoalIDB(goal)
    await saveSettings({ pomodoro, notifications, dailyGoalMs: goal })
    setSaving(false)
    setIsOpen(false)
    toast.success("Settings saved")
  }

  const handleReset = () => {
    setPomodoro(DEFAULT_POMODORO)
    toast.info("Timer lengths reset to the classic 25/5/15.")
  }

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md">
        <SheetHeader className="border-b border-[var(--border)] px-6 py-4">
          <SheetTitle>Settings</SheetTitle>
          <SheetDescription>
            Timer lengths and alerts. These follow your account to any device.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-8 px-6 py-6">
          <section className="flex flex-col gap-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <TimerIcon className="h-4 w-4" /> Pomodoro
            </h3>
            <NumberField
              id="focus-len"
              label="Focus session"
              value={Math.round(pomodoro.focus / ONE_MINUTE)}
              min={1}
              max={240}
              suffix="min"
              onChange={(v) => patch({ focus: v * ONE_MINUTE })}
            />
            <NumberField
              id="break-len"
              label="Short break"
              value={Math.round(pomodoro.break / ONE_MINUTE)}
              min={1}
              max={120}
              suffix="min"
              onChange={(v) => patch({ break: v * ONE_MINUTE })}
            />
            <NumberField
              id="long-break-len"
              label="Long break"
              value={Math.round(pomodoro.longBreak / ONE_MINUTE)}
              min={1}
              max={120}
              suffix="min"
              onChange={(v) => patch({ longBreak: v * ONE_MINUTE })}
            />
            <NumberField
              id="cycles"
              label="Long break after"
              value={pomodoro.cyclesUntilLongBreak}
              min={2}
              max={12}
              suffix="cycles"
              onChange={(v) => patch({ cyclesUntilLongBreak: v })}
            />
            <Button variant="ghost" size="sm" onClick={handleReset} className="self-start px-0">
              Reset to 25 / 5 / 15
            </Button>
          </section>

          <section className="flex flex-col gap-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <VolumeIcon className="h-4 w-4" /> Daily goal
            </h3>
            <NumberField
              id="daily-goal"
              label="Focus target"
              value={Math.round((goal / ONE_HOUR) * 10) / 10}
              min={0.5}
              max={16}
              step={0.5}
              suffix="hours"
              onChange={(v) => setGoal(Math.round(v * ONE_HOUR))}
            />
          </section>

          <section className="flex flex-col gap-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <BellIcon className="h-4 w-4" /> When a phase ends
            </h3>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="sound-alert" className="text-sm font-normal">
                Play a chime
              </Label>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => playChime("focus")} className="h-8 text-xs">
                  Test
                </Button>
                <Switch
                  id="sound-alert"
                  checked={notifications.sound}
                  onCheckedChange={(v) => setNotifications({ ...notifications, sound: v })}
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="desktop-alert" className="text-sm font-normal">
                Desktop notification
              </Label>
              <Switch
                id="desktop-alert"
                checked={notifications.desktop}
                disabled={!canNotify()}
                onCheckedChange={handleDesktopToggle}
              />
            </div>
            {!canNotify() && (
              <p className="text-xs text-[var(--muted-foreground)]">
                This browser doesn&apos;t support notifications.
              </p>
            )}
          </section>
        </div>

        <SheetFooter className="border-t border-[var(--border)] px-6 py-4">
          <Button onClick={handleSave} disabled={saving} className="w-full">
            {saving ? "Saving…" : "Save settings"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
