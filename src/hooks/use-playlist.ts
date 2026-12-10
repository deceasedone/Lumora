"use client"

import { useCallback } from "react"
import { useAtom } from "jotai"

import { AllVideosListAtom } from "@/context/data"
import type { VideoItem } from "@/data/lofi"
import { saveSettings } from "@/hooks/use-settings-sync"

const toSaved = (list: VideoItem[]) =>
  list.map(({ id, title, url, author }) => ({ id, title, url, author }))

// The playlist is part of the account's settings, so it follows the user.
export function usePlaylist() {
  const [videos, setVideos] = useAtom(AllVideosListAtom)

  const commit = useCallback(
    (next: VideoItem[]) => {
      setVideos(next)
      return saveSettings({ playlist: toSaved(next) })
    },
    [setVideos]
  )

  const addVideo = useCallback(
    (video: VideoItem) => {
      if (videos.some((v) => v.url === video.url)) return Promise.resolve()
      return commit([...videos, video])
    },
    [videos, commit]
  )

  const removeVideo = useCallback(
    (url: string) => commit(videos.filter((v) => v.url !== url)),
    [videos, commit]
  )

  const clearPlaylist = useCallback(() => commit([]), [commit])

  return { videos, addVideo, removeVideo, clearPlaylist }
}
