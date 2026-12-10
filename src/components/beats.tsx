"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { ambientRequestAtom, openAmbientDrawerAtom } from "@/context/data"
import { ambientMixAtom, type AmbientMix } from "@/context/settings"
import { SOUND_SCENES, SoundScene } from "@/data/sounds"
import { saveSettings } from "@/hooks/use-settings-sync"
import { useAtom } from "jotai"
import { PlayIcon, RotateCcw, Square } from "lucide-react"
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

const isScene = (id: string) => SOUND_SCENES.some((s) => s.id === id)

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
  // Nothing plays on load: browsers block sound without a gesture, and a mix
  // starting by itself is a surprise. The saved mix is offered as "resume".
  const [activeSounds, setActiveSounds] = useState<Set<string>>(new Set())
  const [loadingSounds, setLoadingSounds] = useState<Set<string>>(new Set())
  const [readySounds, setReadySounds] = useState<Set<string>>(new Set())
  const [mix, setMix] = useAtom(ambientMixAtom)

  const sceneVolumes = useMemo(() => mix?.volumes ?? {}, [mix])
  const lastMix = useMemo(() => (mix?.active ?? []).filter(isScene), [mix])

  const playerRefs = useRef<Map<string, unknown>>(new Map())

  const [drawerOpen, setDrawerOpen] = useAtom(openAmbientDrawerAtom)
  const [request, setRequest] = useAtom(ambientRequestAtom)

  // Swap to a whole mix at once (a Space). Sounds already playing keep going.
  useEffect(() => {
    if (!request || !mix) return
    const ids = Object.keys(request.volumes).filter(isScene)
    setMix({ active: ids, volumes: { ...mix.volumes, ...request.volumes } })
    setActiveSounds(new Set(ids))
    setLoadingSounds(new Set(ids.filter((id) => !readySounds.has(id))))
    setReadySounds((prev) => new Set([...prev].filter((id) => ids.includes(id))))
    setRequest(null)
  }, [request, mix, readySounds, setMix, setRequest])

  // Remember what's playing as the mix to resume next time.
  useEffect(() => {
    if (!mix || activeSounds.size === 0) return
    const active = Array.from(activeSounds)
    if (active.length === mix.active.length && active.every((id) => mix.active.includes(id))) return
    setMix({ ...mix, active })
  }, [activeSounds, mix, setMix])

  useEffect(() => {
    if (!mix) return
    const t = setTimeout(() => void saveSettings({ ambientMix: mix }), 1200)
    return () => clearTimeout(t)
  }, [mix])

  const resumeLastMix = () => {
    setLoadingSounds(new Set(lastMix))
    setActiveSounds(new Set(lastMix))
  }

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
    setMix((prev: AmbientMix | null) => {
      const base = prev ?? { active: [], volumes: {} }
      return { ...base, volumes: { ...base.volumes, [sceneId]: value } }
    })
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
                aria-label="Stop all sounds"
              >
                <Square className="h-4 w-4" />
              </Button>
            )}
            {activeSounds.size === 0 && lastMix.length > 0 && (
              <Button variant="outline" size="sm" onClick={resumeLastMix} className="mx-auto gap-2">
                <RotateCcw className="h-4 w-4" />
                Resume your mix ·{" "}
                {lastMix.map((id) => SOUND_SCENES.find((s) => s.id === id)?.name).join(", ")}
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
