"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useAtom } from "jotai"
import { GripHorizontal, X } from "lucide-react"
import { toast } from "sonner"

import { stickyNotesAtom } from "@/context/settings"
import { saveSettings } from "@/hooks/use-settings-sync"
import { cn } from "@/lib/utils"
import type { NoteColor, StickyNoteData } from "@/utils/api"

const NOTE_WIDTH = 224
const NOTE_HEIGHT = 190
const MAX_NOTES = 12

// Paper colours with dark ink: every pair is well above 7:1.
const PAPER: Record<NoteColor, { paper: string; bar: string }> = {
  yellow: { paper: "#FFF3B0", bar: "#F3DF7A" },
  pink: { paper: "#FFDCE5", bar: "#F4B8C8" },
  green: { paper: "#D9F2D5", bar: "#B1E0AB" },
  blue: { paper: "#D8E9FF", bar: "#AECDF5" },
  lavender: { paper: "#E9DFFF", bar: "#CDBBF4" },
}
const COLORS = Object.keys(PAPER) as NoteColor[]

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

// Keeps a note fully on screen, whatever size the window is now.
function placement(note: StickyNoteData) {
  const w = typeof window === "undefined" ? 1280 : window.innerWidth
  const h = typeof window === "undefined" ? 800 : window.innerHeight
  return {
    left: Math.min(note.x * w, Math.max(0, w - NOTE_WIDTH - 8)),
    top: Math.min(note.y * h, Math.max(0, h - NOTE_HEIGHT - 8)),
  }
}

export function useStickyNotes() {
  const [notes, setNotes] = useAtom(stickyNotesAtom)
  const saveTimer = useRef<number | null>(null)

  const persist = useCallback((next: StickyNoteData[], debounce = 0) => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    if (!debounce) {
      void saveSettings({ stickyNotes: next })
      return
    }
    saveTimer.current = window.setTimeout(() => void saveSettings({ stickyNotes: next }), debounce)
  }, [])

  const update = useCallback(
    (next: StickyNoteData[], debounce = 0) => {
      setNotes(next)
      persist(next, debounce)
    },
    [setNotes, persist]
  )

  const addNote = useCallback(() => {
    const list = notes ?? []
    if (list.length >= MAX_NOTES) {
      toast.info(`You can keep up to ${MAX_NOTES} notes. Delete one to add another.`)
      return
    }
    // New notes cascade from the middle so they don't stack exactly on top of each other.
    const step = (list.length % 6) * 0.03
    const note: StickyNoteData = {
      id: crypto.randomUUID(),
      text: "",
      x: clamp01(0.4 + step),
      y: clamp01(0.28 + step),
      color: COLORS[list.length % COLORS.length],
    }
    update([...list, note])
    // Let it mount, then put the cursor in it.
    window.setTimeout(() => document.getElementById(`note-${note.id}`)?.focus(), 30)
  }, [notes, update])

  return { notes: notes ?? [], update, addNote }
}

function Note({
  note,
  onChange,
  onCommit,
  onDelete,
  onRaise,
}: {
  note: StickyNoteData
  onChange: (patch: Partial<StickyNoteData>) => void
  onCommit: (patch: Partial<StickyNoteData>) => void
  onDelete: () => void
  onRaise: () => void
}) {
  const [drag, setDrag] = useState<{ left: number; top: number } | null>(null)
  const start = useRef<{ px: number; py: number; left: number; top: number } | null>(null)
  const pos = drag ?? placement(note)
  const colors = PAPER[note.color]

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return
    onRaise()
    const p = placement(note)
    start.current = { px: e.clientX, py: e.clientY, left: p.left, top: p.top }
    setDrag(p)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!start.current) return
    const s = start.current
    setDrag({
      left: Math.min(Math.max(0, s.left + e.clientX - s.px), window.innerWidth - NOTE_WIDTH),
      top: Math.min(Math.max(0, s.top + e.clientY - s.py), window.innerHeight - 40),
    })
  }

  const onPointerUp = () => {
    if (!start.current || !drag) return
    start.current = null
    onCommit({ x: clamp01(drag.left / window.innerWidth), y: clamp01(drag.top / window.innerHeight) })
    setDrag(null)
  }

  return (
    <div
      className={cn("pointer-events-auto fixed flex flex-col overflow-hidden rounded-md shadow-xl", drag && "shadow-2xl")}
      style={{ left: pos.left, top: pos.top, width: NOTE_WIDTH, height: NOTE_HEIGHT, background: colors.paper, color: "#2B2A26" }}
      onPointerDown={onRaise}
    >
      <div
        className="flex h-8 shrink-0 cursor-grab touch-none items-center gap-1 px-2 active:cursor-grabbing"
        style={{ background: colors.bar }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <GripHorizontal className="h-4 w-4 opacity-60" aria-hidden />
        <div className="ml-auto flex items-center gap-1">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onCommit({ color: c })}
              aria-label={`${c} paper`}
              aria-pressed={note.color === c}
              className={cn(
                "h-3.5 w-3.5 rounded-full border border-black/25",
                note.color === c && "ring-2 ring-black/50 ring-offset-1"
              )}
              style={{ background: PAPER[c].paper }}
            />
          ))}
          <button
            type="button"
            onClick={onDelete}
            aria-label="Delete note"
            className="ml-1 flex h-6 w-6 items-center justify-center rounded hover:bg-black/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <textarea
        id={`note-${note.id}`}
        value={note.text}
        onChange={(e) => onChange({ text: e.target.value.slice(0, 2000) })}
        placeholder="Write a note…"
        aria-label="Sticky note"
        className="flex-1 resize-none bg-transparent p-3 text-sm leading-relaxed outline-none placeholder:text-black/45"
      />
    </div>
  )
}

// Notes float above the wallpaper and stay where you put them.
export function StickyNotes() {
  const { notes, update } = useStickyNotes()
  const [, setViewport] = useState(0)

  // Re-place notes (clamped on screen) when the window size changes.
  useEffect(() => {
    const onResize = () => setViewport((n) => n + 1)
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])

  const patch = (id: string, change: Partial<StickyNoteData>, debounce = 0) =>
    update(notes.map((n) => (n.id === id ? { ...n, ...change } : n)), debounce)

  const raise = (id: string) => {
    if (notes[notes.length - 1]?.id === id) return
    const note = notes.find((n) => n.id === id)
    if (note) update([...notes.filter((n) => n.id !== id), note], 800)
  }

  if (!notes.length) return null

  return (
    <div className="pointer-events-none fixed inset-0 z-20" aria-label="Sticky notes">
      {notes.map((note) => (
        <Note
          key={note.id}
          note={note}
          onChange={(change) => patch(note.id, change, 700)}
          onCommit={(change) => patch(note.id, change)}
          onDelete={() => update(notes.filter((n) => n.id !== note.id))}
          onRaise={() => raise(note.id)}
        />
      ))}
    </div>
  )
}
