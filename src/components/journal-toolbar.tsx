"use client"

import type { Editor } from "@tiptap/react"
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Undo2,
} from "lucide-react"

import { cn } from "@/lib/utils"

type Action = {
  icon: typeof Bold
  label: string
  run: (e: Editor) => void
  active?: (e: Editor) => boolean
}

const GROUPS: Action[][] = [
  [
    { icon: Bold, label: "Bold", run: (e) => e.chain().focus().toggleBold().run(), active: (e) => e.isActive("bold") },
    { icon: Italic, label: "Italic", run: (e) => e.chain().focus().toggleItalic().run(), active: (e) => e.isActive("italic") },
    { icon: Strikethrough, label: "Strikethrough", run: (e) => e.chain().focus().toggleStrike().run(), active: (e) => e.isActive("strike") },
    { icon: Code, label: "Inline code", run: (e) => e.chain().focus().toggleCode().run(), active: (e) => e.isActive("code") },
  ],
  [
    { icon: Heading1, label: "Heading 1", run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run(), active: (e) => e.isActive("heading", { level: 1 }) },
    { icon: Heading2, label: "Heading 2", run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(), active: (e) => e.isActive("heading", { level: 2 }) },
  ],
  [
    { icon: List, label: "Bullet list", run: (e) => e.chain().focus().toggleBulletList().run(), active: (e) => e.isActive("bulletList") },
    { icon: ListOrdered, label: "Numbered list", run: (e) => e.chain().focus().toggleOrderedList().run(), active: (e) => e.isActive("orderedList") },
    { icon: Quote, label: "Quote", run: (e) => e.chain().focus().toggleBlockquote().run(), active: (e) => e.isActive("blockquote") },
  ],
  [
    { icon: Undo2, label: "Undo", run: (e) => e.chain().focus().undo().run() },
    { icon: Redo2, label: "Redo", run: (e) => e.chain().focus().redo().run() },
  ],
]

export function JournalToolbar({ editor, words }: { editor: Editor | null; words: number }) {
  if (!editor) return null

  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)] px-3 py-2">
      {GROUPS.map((group, gi) => (
        <div key={gi} className="flex items-center gap-0.5">
          {gi > 0 && <span className="mx-1 h-5 w-px bg-[var(--border)]" aria-hidden />}
          {group.map(({ icon: Icon, label, run, active }) => {
            const isActive = active?.(editor) ?? false
            return (
              <button
                key={label}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={isActive}
                onClick={() => run(editor)}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-[calc(var(--radius)-3px)] transition-colors",
                  "hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)]",
                  "focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:outline-none",
                  isActive
                    ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                    : "text-[var(--muted-foreground)]"
                )}
              >
                <Icon className="h-4 w-4" />
              </button>
            )
          })}
        </div>
      ))}
      <span className="ml-auto text-xs tabular-nums text-[var(--muted-foreground)]">
        {words} {words === 1 ? "word" : "words"}
      </span>
    </div>
  )
}
