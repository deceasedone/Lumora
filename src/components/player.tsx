"use client"

import { useEffect, useLayoutEffect, useState, type CSSProperties } from "react"
import dynamic from "next/dynamic"
import { toast } from "sonner"
import { PauseIcon, PlayIcon, SkipBackIcon, SkipForwardIcon, XIcon } from "lucide-react"
import { useAtom, useAtomValue, useSetAtom } from "jotai"

import {
  AllVideosListAtom,
  CurrentlyPlayingMediaAtom,
  unplayableChannelsAtom,
  isMediaPlayingAtom,
  MediaDurationAtom,
  MediaProgressAtom,
  playerSlotAtom,
  playerVolumeAtom,
} from "@/context/data"
import { cn } from "@/lib/utils"

import { PlayerControls, useChannelSwitcher } from "./controls"
import { Button } from "./ui/button"

const ReactPlayer = dynamic(() => import("react-player"), {
  ssr: false,
})

// The one media element, shared by the dashboard controls (for seeking).
export const mediaElementRef: { current: HTMLVideoElement | null } = { current: null }

const MINI_WIDTH = 288
const MINI_GAP = 16

// Dashboard card: reserves the video's space and holds the full controls.
// The video itself is drawn by PersistentPlayer on top of the slot.
export function Player() {
  const setSlot = useSetAtom(playerSlotAtom)
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 md:gap-3">
      {/* Never taller than 16:9: on a portrait monitor the video stays a
          video with its controls right below, instead of a tall strip. On a
          landscape screen the box shrinks to fit and the video fills it. */}
      <div className="flex min-h-0 shrink basis-auto items-start justify-center">
        <div ref={setSlot} className="relative aspect-video max-h-full w-full" />
      </div>
      <PlayerControls playerRef={mediaElementRef} />
    </div>
  )
}

type Box = { top: number; left: number; width: number; height: number; clipTop: number; clipBottom: number }

// Keeps the docked video lined up with its slot through scrolling and resizing.
function useSlotBox(slot: HTMLElement | null): Box | null {
  const [box, setBox] = useState<Box | null>(null)

  useLayoutEffect(() => {
    if (!slot) {
      setBox(null)
      return
    }
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const r = slot.getBoundingClientRect()
        // Clip to the scrolling area so the video never slides over the nav.
        const area = slot.closest("main")?.getBoundingClientRect()
        setBox({
          top: r.top,
          left: r.left,
          width: r.width,
          height: r.height,
          clipTop: area ? Math.max(0, area.top - r.top) : 0,
          clipBottom: area ? Math.max(0, r.bottom - area.bottom) : 0,
        })
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(slot)
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", measure, true)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure, true)
    }
  }, [slot])

  return box
}

/**
 * Mounted once in the app shell so music keeps playing between pages. An
 * iframe reloads if it moves in the DOM, so it never moves: on the dashboard
 * it's positioned over the card's slot, elsewhere it shrinks into a corner.
 */
export function PersistentPlayer() {
  const [currentChannel, setCurrentChannel] = useAtom(CurrentlyPlayingMediaAtom)
  const playlist = useAtomValue(AllVideosListAtom)
  const [unplayable, setUnplayable] = useAtom(unplayableChannelsAtom)
  const volume = useAtomValue(playerVolumeAtom)
  const setVideoProgress = useSetAtom(MediaProgressAtom)
  const setMediaDuration = useSetAtom(MediaDurationAtom)
  const [isMediaPlaying, setIsMediaPlaying] = useAtom(isMediaPlayingAtom)
  const slot = useAtomValue(playerSlotAtom)
  const box = useSlotBox(slot)
  const switchChannel = useChannelSwitcher()

  // Away from the dashboard the player stays only once something was played.
  const [started, setStarted] = useState(false)
  useEffect(() => {
    if (isMediaPlaying) setStarted(true)
  }, [isMediaPlaying])

  const mode = slot ? "docked" : started ? "mini" : null

  // Lets toasts stack above the mini player instead of covering it.
  useEffect(() => {
    const root = document.documentElement
    if (mode === "mini") root.style.setProperty("--mini-player-space", `${Math.round((MINI_WIDTH * 9) / 16) + 64}px`)
    else root.style.removeProperty("--mini-player-space")
  }, [mode])

  // 24/7 streams end and get replaced, and some videos refuse embedding.
  // Move on to the next playable channel instead of leaving a dead player.
  const skipUnplayable = () => {
    if (!currentChannel) return
    const dead = new Set(unplayable).add(currentChannel.src)
    setUnplayable(dead)

    const at = playlist.findIndex((v) => v.url === currentChannel.src)
    const rotated = [...playlist.slice(at + 1), ...playlist.slice(0, Math.max(at + 1, 0))]
    const next = rotated.find((v) => !dead.has(v.url))
    const failed = playlist[at]?.title ?? "That stream"

    if (next) {
      setCurrentChannel({ type: "video", src: next.url })
      toast.info(`${failed} isn't available — switched to ${next.title}`)
    } else {
      setIsMediaPlaying(false)
      toast.error("None of the channels in your playlist can be played right now.")
    }
  }

  if (!currentChannel || !mode) return null

  const title = playlist.find((v) => v.url === currentChannel.src)?.title ?? "Now playing"

  const frameStyle: CSSProperties =
    mode === "docked"
      ? box
        ? {
            top: box.top,
            left: box.left,
            width: box.width,
            height: box.height,
            clipPath: `inset(${box.clipTop}px 0 ${box.clipBottom}px 0)`,
          }
        : { visibility: "hidden" }
      : { right: MINI_GAP, bottom: MINI_GAP, width: `min(${MINI_WIDTH}px, calc(100vw - ${MINI_GAP * 2}px))` }

  return (
    <div
      style={frameStyle}
      className={cn(
        "fixed overflow-hidden",
        mode === "docked"
          ? "z-30 rounded-lg border-4 border-[var(--border)] shadow-md"
          : "z-40 rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--card-foreground)] shadow-2xl"
      )}
      role={mode === "mini" ? "region" : undefined}
      aria-label={mode === "mini" ? "Music player" : undefined}
    >
      <div className={mode === "docked" ? "h-full w-full" : "aspect-video w-full"}>
        <ReactPlayer
          ref={(el: HTMLVideoElement | null) => {
            mediaElementRef.current = el
          }}
          loop
          style={{ borderRadius: mode === "docked" ? "var(--radius)" : 0, overflow: "hidden" }}
          src={currentChannel.src}
          width="100%"
          height="100%"
          controls={false}
          playsInline
          wrapper={undefined}
          onPlay={() => setIsMediaPlaying(true)}
          onPause={() => setIsMediaPlaying(false)}
          onError={skipUnplayable}
          playing={isMediaPlaying}
          volume={volume[0] / 100}
          onTimeUpdate={(event) => {
            const target = event.target as HTMLMediaElement
            const duration = target.duration
            if (!duration || isNaN(duration)) {
              setMediaDuration(0)
              return
            }
            setMediaDuration(duration)
            setVideoProgress(target.currentTime / duration)
          }}
          config={{
            youtube: {
              disablekb: 0,
              rel: 0,
              fs: 1,
              iv_load_policy: 3,
            },
          }}
        />
      </div>

      {mode === "mini" && (
        <div className="flex items-center gap-1 px-2 py-1.5">
          <p className="min-w-0 flex-1 truncate px-1 text-xs font-medium" title={title}>
            {title}
          </p>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => switchChannel("prev")} aria-label="Previous channel">
            <SkipBackIcon className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setIsMediaPlaying(!isMediaPlaying)}
            aria-label={isMediaPlaying ? "Pause music" : "Play music"}
          >
            {isMediaPlaying ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => switchChannel("next")} aria-label="Next channel">
            <SkipForwardIcon className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              setIsMediaPlaying(false)
              setStarted(false)
            }}
            aria-label="Stop and close the player"
          >
            <XIcon className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
