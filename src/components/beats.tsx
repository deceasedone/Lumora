"use client"

import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { openAmbientDrawerAtom } from "@/context/data"
import { SOUND_SCENES, SoundScene } from "@/data/sounds"
import { getSetting, setSetting } from "@/utils/idb.util"
import { saveSettings } from "@/hooks/use-settings-sync"
import { useAtom } from "jotai"
import { PlayIcon, Square } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"

// Updated import for v3 - using lazy loading
const ReactPlayer = dynamic(() => import("react-player"), {
  ssr: false,
})

const DEFAULT_SCENE_VOLUME = 70
const MIX_SETTING_KEY = "ambientMix"

type AmbientMix = { active: string[]; volumes: Record<string, number> }

type BeatCardProps = {
  scene: SoundScene
  isActive: boolean
  isLoading: boolean
  onToggle: () => void
}

function BeatCard({ scene, isActive, isLoading, onToggle }: BeatCardProps) {
  const Icon = scene.icon

  return (
    <Button
      variant="ghost"
      className={cn(
        "h-24 w-full rounded-xl border-2 p-4 transition-all duration-300 hover:scale-105",
        isActive
          ? `bg-gradient-to-br ${scene.activeColor} border-current shadow-lg`
          : `bg-gradient-to-br ${scene.color} border-border/50 hover:border-border`
      )}
      onClick={onToggle}
      disabled={isLoading}
    >
      <div className="flex flex-col items-center gap-2">
        <div className="relative">
          <Icon
            className={cn(
              "h-8 w-8 transition-colors",
              isActive ? scene.iconColor : "text-muted-foreground"
            )}
          />
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            </div>
          )}
          {isActive && !isLoading && (
            <div className="absolute -top-1 -right-1">
              <div className="h-3 w-3 animate-pulse rounded-full bg-current" />
            </div>
          )}
        </div>
        <span
          className={cn(
            "text-sm font-medium",
            isActive ? "text-foreground" : "text-muted-foreground"
          )}
        >
          {scene.name}
        </span>
      </div>
    </Button>
  )
}

export function AudioManager() {
  const [activeSounds, setActiveSounds] = useState<Set<string>>(new Set())
  const [loadingSounds, setLoadingSounds] = useState<Set<string>>(new Set())
  const [readySounds, setReadySounds] = useState<Set<string>>(new Set())
  const [sceneVolumes, setSceneVolumes] = useState<Record<string, number>>({})
  const [restored, setRestored] = useState(false)

  const playerRefs = useRef<Map<string, unknown>>(new Map())

  const [drawerOpen, setDrawerOpen] = useAtom(openAmbientDrawerAtom)

  useEffect(() => {
    ;(async () => {
      const saved = await getSetting<AmbientMix>(MIX_SETTING_KEY)
      if (saved) {
        const valid = (saved.active ?? []).filter((id) =>
          SOUND_SCENES.some((s) => s.id === id)
        )
        setActiveSounds(new Set(valid))
        setLoadingSounds(new Set(valid))
        setSceneVolumes(saved.volumes ?? {})
      }
      setRestored(true)
    })()
  }, [])

  useEffect(() => {
    if (!restored) return
    const mix: AmbientMix = { active: Array.from(activeSounds), volumes: sceneVolumes }
    setSetting<AmbientMix>(MIX_SETTING_KEY, mix)
    const t = setTimeout(() => void saveSettings({ ambientMix: mix }), 1200)
    return () => clearTimeout(t)
  }, [activeSounds, sceneVolumes, restored])

  const toggleSound = (sceneId: string) => {
    const isActive = activeSounds.has(sceneId)

    if (isActive) {
      setActiveSounds((prev) => {
        const next = new Set(prev)
        next.delete(sceneId)
        return next
      })
      setReadySounds((prev) => {
        const next = new Set(prev)
        next.delete(sceneId)
        return next
      })
    } else {
      setLoadingSounds((prev) => new Set(prev).add(sceneId))
      setActiveSounds((prev) => new Set(prev).add(sceneId))
    }
  }

  const stopAllSounds = () => {
    setActiveSounds(new Set())
    setLoadingSounds(new Set())
    setReadySounds(new Set())
  }

  const handlePlayerReady = (sceneId: string) => {
    setLoadingSounds((prev) => {
      const next = new Set(prev)
      next.delete(sceneId)
      return next
    })
    setReadySounds((prev) => new Set(prev).add(sceneId))
  }

  const handlePlayerStart = (sceneId: string) => {
    setLoadingSounds((prev) => {
      const next = new Set(prev)
      next.delete(sceneId)
      return next
    })
    setReadySounds((prev) => new Set(prev).add(sceneId))
  }

  const handlePlayerError = (sceneId: string, name: string) => {
    toast.error(`${name} is unavailable right now.`)
    setActiveSounds((prev) => {
      const next = new Set(prev)
      next.delete(sceneId)
      return next
    })
    setLoadingSounds((prev) => {
      const next = new Set(prev)
      next.delete(sceneId)
      return next
    })
  }

  const setSceneVolume = (sceneId: string, value: number) => {
    setSceneVolumes((prev) => ({ ...prev, [sceneId]: value }))
  }

  return (
    <div>
      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DrawerContent className="flex max-h-[80vh] flex-col">
          <DrawerHeader className="relative flex-shrink-0">
            <DrawerTitle className="text-center text-2xl font-bold">
              Ambient Sounds
            </DrawerTitle>
            <div className="text-muted-foreground mb-6 text-center">
              Mix and match sounds to create your perfect atmosphere
            </div>
            {activeSounds.size > 0 && (
              <Button
                variant="destructive"
                size="sm"
                onClick={stopAllSounds}
                className="absolute top-4 right-4 gap-2"
              >
                <Square className="h-4 w-4" />
              </Button>
            )}
          </DrawerHeader>

          <div className="flex-1 overflow-y-auto px-6 pb-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {SOUND_SCENES.map((scene) => (
                <BeatCard
                  key={scene.id}
                  scene={scene}
                  isActive={activeSounds.has(scene.id)}
                  isLoading={
                    loadingSounds.has(scene.id) && !readySounds.has(scene.id)
                  }
                  onToggle={() => toggleSound(scene.id)}
                />
              ))}
            </div>

            {activeSounds.size > 0 && (
              <div className="mt-6 rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
                <div className="text-muted-foreground mb-3 flex items-center gap-2 text-sm font-medium">
                  <PlayIcon className="h-4 w-4" />
                  <span>Your mix · {activeSounds.size} playing</span>
                </div>
                <div className="flex flex-col gap-3">
                  {SOUND_SCENES.filter((scene) => activeSounds.has(scene.id)).map((scene) => {
                    const value = sceneVolumes[scene.id] ?? DEFAULT_SCENE_VOLUME
                    return (
                      <div key={scene.id} className="flex items-center gap-3">
                        <scene.icon className={cn("h-4 w-4 shrink-0", scene.iconColor)} />
                        <span className="w-20 shrink-0 truncate text-sm">{scene.name}</span>
                        <Slider
                          value={[value]}
                          onValueChange={(v) => setSceneVolume(scene.id, v[0])}
                          max={100}
                          step={1}
                          aria-label={`${scene.name} volume`}
                          className="flex-1"
                        />
                        <span className="text-muted-foreground w-9 shrink-0 text-right text-xs tabular-nums">
                          {value}%
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Only active scenes are mounted; each is a full YouTube embed. */}
      <div className="hidden">
        {SOUND_SCENES.filter((scene) => activeSounds.has(scene.id)).map((scene) => (
          <ReactPlayer
            key={scene.id}
            ref={(player) => {
              if (player) playerRefs.current.set(scene.id, player)
            }}
            src={scene.url}
            playing
            loop
            volume={(sceneVolumes[scene.id] ?? DEFAULT_SCENE_VOLUME) / 100}
            width="1px"
            height="1px"
            wrapper={undefined}
            onReady={() => handlePlayerReady(scene.id)}
            onPlay={() => handlePlayerStart(scene.id)}
            onError={() => handlePlayerError(scene.id, scene.name)}
            onWaiting={() => setLoadingSounds((prev) => new Set(prev).add(scene.id))}
            onPlaying={() =>
              setLoadingSounds((prev) => {
                const next = new Set(prev)
                next.delete(scene.id)
                return next
              })
            }
            config={{
              youtube: {
                disablekb: 1,
                rel: 0,
                iv_load_policy: 3,
              },
            }}
          />
        ))}
      </div>
    </div>
  )
}
