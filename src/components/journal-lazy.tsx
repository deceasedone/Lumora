"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { useAtomValue } from "jotai"

import { openJournalAtom } from "@/context/data"

const loadJournal = () => import("@/components/journal")

const JournalSheet = dynamic(() => loadJournal().then((m) => m.Journal), { ssr: false })

// The quick-entry sheet carries the whole rich-text editor (~110 kB gzipped).
// Keep it off the first load; mount it the first time it's opened, and fetch
// it in the background once the page has settled so that first open is quick.
export function LazyJournal() {
  const open = useAtomValue(openJournalAtom)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    if (open) setMounted(true)
  }, [open])

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (connection?.saveData) return
    const timer = window.setTimeout(() => void loadJournal(), 4000)
    return () => window.clearTimeout(timer)
  }, [])

  return mounted ? <JournalSheet /> : null
}
