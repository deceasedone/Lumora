"use client"

import { useEffect, useRef, useState } from "react"
import type { RefObject } from "react"
import {
  AllVideosListAtom,
  CurrentlyPlayingMediaAtom,
  unplayableChannelsAtom,
  isMediaPlayingAtom,
  MediaDurationAtom,
  MediaProgressAtom,
  playerVolumeAtom,
} from "@/context/data"

import { useAtom, useAtomValue } from "jotai"
import {
  MinusIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  SkipBackIcon,
  SkipForwardIcon,
  Volume2Icon,
  VolumeOffIcon,
  VolumeXIcon,
} from "lucide-react"
import { AnimatePresence, motion } from "motion/react"

import { saveSettings } from "@/hooks/use-settings-sync"

import { AllVideoPanel } from "./overlay"
import { Button } from "./ui/button"
import { Slider } from "./ui/slider"

// Steps through the playlist, skipping channels that already failed to embed
// this visit; falls back to the plain neighbour if every one did.
export function useChannelSwitcher() {
  const [currentlyPlayingMedia, setCurrentlyPlayingMedia] = useAtom(CurrentlyPlayingMediaAtom)
  const allVideosList = useAtomValue(AllVideosListAtom)
  const unplayable = useAtomValue(unplayableChannelsAtom)

  return (direction: "next" | "prev") => {
    const count = allVideosList.length
    if (count === 0) return

    const currentIndex = allVideosList.findIndex((video) => video.url === currentlyPlayingMedia?.src)
    const step = direction === "next" ? 1 : -1

    for (let i = 1; i <= count; i++) {
      const candidate = allVideosList[(((currentIndex + step * i) % count) + count) % count]
      if (!unplayable.has(candidate.url)) {
        setCurrentlyPlayingMedia({ type: "video", src: candidate.url })
        return
      }
    }
    const fallback = allVideosList[(((currentIndex + step) % count) + count) % count]
    setCurrentlyPlayingMedia({ type: "video", src: fallback.url })
  }
}

export function PlayerControls({
  playerRef,
}: {
  playerRef: RefObject<HTMLVideoElement | null>
}) {
  const [isPlaying, setIsPlaying] = useAtom(isMediaPlayingAtom)
  const [volume, setVolume] = useAtom(playerVolumeAtom)
  const [videoProgress, setVideoProgress] = useAtom(MediaProgressAtom)
  const currentlyPlayingMedia = useAtomValue(CurrentlyPlayingMediaAtom)

  const [isHoveringVolume, setIsHoveringVolume] = useState<boolean>(false)
  const firstRun = useRef(true)

  // Debounced so dragging the slider doesn't fire a request per pixel.
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    const t = setTimeout(() => {
      void saveSettings({
        playerVolume: volume[0],
        ...(currentlyPlayingMedia?.src ? { lastChannel: currentlyPlayingMedia.src } : {}),
      })
    }, 1200)
    return () => clearTimeout(t)
  }, [volume, currentlyPlayingMedia?.src])

  const [previousVolume, setPreviousVolume] = useState<number>(volume[0])
  const isMuted = volume[0] === 0

  const duration = useAtomValue(MediaDurationAtom)
  const isLive = !duration || !isFinite(duration)

  const handleChannelChange = useChannelSwitcher()



  const handleVolumeChange = (direction: "up" | "down") => {
    const currentVol = volume[0]
    if (direction === "up" && currentVol < 100) {
      const newVolume = Math.min(100, currentVol + 10)
      setVolume([newVolume])
      if (newVolume > 0) {
        setPreviousVolume(newVolume)
      }
    } else if (direction === "down" && currentVol > 0) {
      const newVolume = Math.max(0, currentVol - 10)
      setVolume([newVolume])
      if (newVolume > 0) {
        setPreviousVolume(newVolume)
      }
    }
  }

  const handleMuteToggle = () => {
    if (isMuted) {
      // Unmute: restore previous volume or set to 50 if no previous volume
      const restoreVolume = previousVolume > 0 ? previousVolume : 50
      setVolume([restoreVolume])
    } else {
      // Mute: save current volume and set to 0
      setPreviousVolume(volume[0])
      setVolume([0])
    }
  }

  const handleSliderChange = (newVolume: number[]) => {
    setVolume(newVolume)
    if (newVolume[0] > 0) {
      setPreviousVolume(newVolume[0])
    }
  }

  return (
    <div className="shrink-0">
      {/* Large screen single row */}
      <div className="hidden items-center justify-between gap-3 px-1 lg:flex">
        <div className="flex w-full items-center justify-between gap-1">
          {/* Left side controls */}
          <div className="flex shrink-0 items-center gap-1">
            <Button
              size="sm"
              onClick={() => handleChannelChange("prev")}
              className="hover:bg-accent hover:text-accent-foreground h-8 w-8 transition-colors"
            >
              <SkipBackIcon className="h-3 w-3" />
            </Button>
            <Button
              size="sm"
              onClick={() => setIsPlaying(!isPlaying)}
              className="hover:bg-accent hover:text-accent-foreground h-9 w-9 transition-colors"
            >
              {isPlaying ? (
                <PauseIcon className="h-4 w-4" />
              ) : (
                <PlayIcon className="h-4 w-4" />
              )}
            </Button>
            <Button
              size="sm"
              onClick={() => handleChannelChange("next")}
              className="hover:bg-accent hover:text-accent-foreground h-8 w-8 transition-colors"
            >
              <SkipForwardIcon className="h-3 w-3" />
            </Button>
          </div>

          {/* Volume Control with Expanded Area */}
          <div className="relative flex shrink-0 items-center">
            <div
              className="relative flex items-center"
              onMouseEnter={() => setIsHoveringVolume(true)}
              onMouseLeave={() => setIsHoveringVolume(false)}
            >
              <Button
                variant="outline"
                size="icon"
                onClick={handleMuteToggle}
                className="hover:bg-accent hover:text-accent-foreground border-border relative z-10 transition-all duration-300 hover:scale-105"
              >
                <motion.div
                  initial={false}
                  animate={{
                    scale: isMuted ? 1.1 : 1,
                    rotate: isMuted ? [0, -10, 10, 0] : 0,
                  }}
                  transition={{ duration: 0.3 }}
                >
                  {volume[0] === 0 ? (
                    <VolumeOffIcon className="h-4 w-4" />
                  ) : volume[0] < 50 ? (
                    <VolumeXIcon className="h-4 w-4" />
                  ) : (
                    <Volume2Icon className="h-4 w-4" />
                  )}
                </motion.div>
              </Button>

              <AnimatePresence>
                {isHoveringVolume && (
                  <motion.div
                    initial={{
                      opacity: 0,
                      x: -20,
                      scale: 0.9,
                      filter: "blur(4px)",
                    }}
                    animate={{
                      opacity: 1,
                      x: 0,
                      scale: 1,
                      filter: "blur(0px)",
                    }}
                    exit={{
                      opacity: 0,
                      x: -20,
                      scale: 0.9,
                      filter: "blur(4px)",
                    }}
                    transition={{
                      type: "spring",
                      stiffness: 500,
                      damping: 30,
                      duration: 0.3,
                    }}
                    className="border-border bg-popover/95 absolute left-full z-20 ml-2 flex items-center gap-3 rounded-lg border p-3 shadow-xl backdrop-blur-md"
                    style={{
                      backdropFilter: "blur(12px)",
                    }}
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleVolumeChange("down")}
                      className="hover:bg-destructive/10 hover:text-destructive border-border h-7 w-7 transition-all duration-200 hover:scale-110"
                    >
                      <MinusIcon className="h-3 w-3" />
                    </Button>

                    <div className="flex min-w-[140px] items-center gap-3">
                      <Slider
                        value={volume}
                        onValueChange={handleSliderChange}
                        max={100}
                        step={1}
                        className="[&_[role=slider]]:bg-primary [&_[role=slider]]:border-primary-foreground [&_.slider-track]:bg-muted [&_.slider-range]:bg-primary flex-1"
                      />
                      <motion.span
                        className="text-muted-foreground min-w-[32px] shrink-0 text-xs font-medium"
                        key={volume[0]}
                        initial={{
                          scale: 1.2,
                          color: "hsl(var(--primary))",
                        }}
                        animate={{
                          scale: 1,
                          color: "hsl(var(--muted-foreground))",
                        }}
                        transition={{ duration: 0.2 }}
                      >
                        {volume[0]}%
                      </motion.span>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleVolumeChange("up")}
                      className="hover:bg-accent/20 hover:text-accent-foreground border-border h-7 w-7 transition-all duration-200 hover:scale-110"
                    >
                      <PlusIcon className="h-3 w-3" />
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Right side controls with responsive behavior */}
          <motion.div
            className="flex min-w-0 flex-1 items-center gap-4"
            animate={{
              opacity: isHoveringVolume ? 0.7 : 1,
            }}
            transition={{
              type: "spring",
              stiffness: 400,
              damping: 30,
              duration: 0.3,
            }}
          >
            {/* Progress Slider */}
            <motion.div
              className="min-w-0 flex-1"
              animate={{
                scale: isHoveringVolume ? 0.95 : 1,
              }}
              transition={{ duration: 0.3 }}
            >
              <Slider
                value={[videoProgress * 100]}
                onValueChange={(value) => {
                  const fraction = value[0] / 100
                  setVideoProgress(fraction)
                  if (playerRef.current && !isLive) {
                    playerRef.current.currentTime = fraction * duration
                  }
                }}
                max={100}
                step={0.1}
                disabled={isLive}
                className="[&_[role=slider]]:bg-primary [&_[role=slider]]:border-primary-foreground [&_.slider-track]:bg-muted [&_.slider-range]:bg-primary w-full"
              />
            </motion.div>

            {/* All Videos Panel */}
            <motion.div
              animate={{
                scale: isHoveringVolume ? 0.95 : 1,
              }}
              transition={{ duration: 0.3 }}
            >
              <AllVideoPanel />
            </motion.div>
          </motion.div>
        </div>
      </div>

      {/* Mobile/Small screen layout */}
      <div className="flex flex-col gap-2 lg:hidden">
        {/* Top row - Main controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleChannelChange("prev")}
              className="hover:bg-accent hover:text-accent-foreground border-border h-8 w-8 transition-colors"
            >
              <SkipBackIcon className="h-3 w-3" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsPlaying(!isPlaying)}
              className="hover:bg-accent hover:text-accent-foreground border-border h-9 w-9 transition-colors"
            >
              {isPlaying ? (
                <PauseIcon className="h-4 w-4" />
              ) : (
                <PlayIcon className="h-4 w-4" />
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleChannelChange("next")}
              className="hover:bg-accent hover:text-accent-foreground border-border h-8 w-8 transition-colors"
            >
              <SkipForwardIcon className="h-3 w-3" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={handleMuteToggle}
              className="hover:bg-accent hover:text-accent-foreground border-border h-8 w-8 transition-colors"
            >
              {volume[0] === 0 ? (
                <VolumeOffIcon className="h-3 w-3" />
              ) : (
                <Volume2Icon className="h-3 w-3" />
              )}
            </Button>
            <AllVideoPanel />
          </div>
        </div>

        {/* Bottom row - Progress and volume */}
        <div className="flex items-center gap-2">
          <Slider
            value={[videoProgress * 100]}
            onValueChange={(value) => {
              const fraction = value[0] / 100
              setVideoProgress(fraction)
              if (playerRef.current && !isLive) {
                playerRef.current.currentTime = fraction * duration
              }
            }}
            max={100}
            step={0.1}
            disabled={isLive}
            className="[&_[role=slider]]:bg-primary [&_[role=slider]]:border-primary-foreground [&_.slider-track]:bg-muted [&_.slider-range]:bg-primary flex-1"
          />
          <div className="flex min-w-[120px] items-center gap-1">
            <Slider
              value={volume}
              onValueChange={handleSliderChange}
              max={100}
              step={1}
              className="[&_[role=slider]]:bg-primary [&_[role=slider]]:border-primary-foreground [&_.slider-track]:bg-muted [&_.slider-range]:bg-primary flex-1"
            />
            <span className="text-muted-foreground min-w-[28px] text-xs">
              {volume[0]}%
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
