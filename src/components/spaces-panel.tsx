"use client"

import { useRef } from "react"
import { Check } from "lucide-react"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { SPACES, type Space } from "@/data/spaces"
import { SOUND_SCENES } from "@/data/sounds"
import { allWallpapers, type Wallpaper } from "@/lib/wallpaper-data"
import { cn } from "@/lib/utils"

export function wallpaperForSpace(space: Space): Wallpaper | undefined {
  return allWallpapers.find((w) => w.type === "pixabay" && w.name === space.wallpaper)
}

const soundNames = (space: Space) =>
  Object.keys(space.sounds)
    .map((id) => SOUND_SCENES.find((s) => s.id === id)?.name)
    .filter(Boolean)
    .join(" + ")

function SpaceTile({ space, active, onPick }: { space: Space; active: boolean; onPick: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const clip = wallpaperForSpace(space)

  // Previews move only while pointed at, and never with reduced motion on.
  const preview = (play: boolean) => {
    const el = video.current
    if (!el) return
    if (play && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) void el.play().catch(() => {})
    else el.pause()
  }

  return (
    <button
      type="button"
      onClick={onPick}
      onMouseEnter={() => preview(true)}
      onMouseLeave={() => preview(false)}
      onFocus={() => preview(true)}
      onBlur={() => preview(false)}
      aria-pressed={active}
      className="group text-left outline-none"
    >
      <div
        className={cn(
          "relative aspect-video overflow-hidden rounded-xl bg-white/10 ring-1 ring-white/15 transition-shadow group-focus-visible:ring-2 group-focus-visible:ring-white",
          active && "ring-2 ring-white"
        )}
      >
        {clip && (
          <video
            ref={video}
            src={`${clip.id}#t=1`}
            muted
            loop
            playsInline
            preload="metadata"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
        {active && (
          <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-white text-black">
            <Check className="h-3.5 w-3.5" aria-hidden />
          </span>
        )}
      </div>
      <p className="mt-2 text-sm font-semibold text-white">{space.name}</p>
      <p className="text-xs text-white/65">{space.description}</p>
      <p className="mt-0.5 text-[11px] text-white/45">{soundNames(space)}</p>
    </button>
  )
}

export function SpacesPanel({
  open,
  onOpenChange,
  activeId,
  onPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  activeId: string | null
  onPick: (space: Space) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto border-white/15 bg-black/55 p-5 text-white backdrop-blur-xl sm:max-w-3xl [&>[data-slot=dialog-close]]:text-white">
        <DialogHeader>
          <DialogTitle className="text-white">Spaces</DialogTitle>
          <DialogDescription className="text-white/65">
            Pick a scene and its sounds start with it. Fine-tune the mix any time from ambient sounds.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
          {SPACES.map((space) => (
            <SpaceTile
              key={space.id}
              space={space}
              active={space.id === activeId}
              onPick={() => {
                onPick(space)
                onOpenChange(false)
              }}
            />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
