"use client"

import { useState } from "react"
import { Flag, TagIcon, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { PRIORITY_LABELS, type Priority } from "@/utils/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

// Priority reads as a colour first and a word second, so a list scans at a glance.
const PRIORITY_STYLES: Record<Priority, string> = {
  0: "text-[var(--muted-foreground)]",
  1: "text-[var(--chart-2)]",
  2: "text-[var(--chart-4)]",
  3: "text-[var(--destructive)]",
}

export function PriorityFlag({ value }: { value: Priority }) {
  if (!value) return null
  return (
    <span
      title={`${PRIORITY_LABELS[value]} priority`}
      className={cn("flex items-center gap-1 text-[11px] font-medium", PRIORITY_STYLES[value])}
    >
      <Flag className="h-3 w-3 fill-current" />
      {PRIORITY_LABELS[value]}
    </span>
  )
}

export function PriorityPicker({
  value,
  onChange,
  compact = false,
}: {
  value: Priority
  onChange: (p: Priority) => void
  compact?: boolean
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn("h-8 gap-1.5", compact && "w-8 p-0")}
          title={`Priority: ${PRIORITY_LABELS[value]}`}
        >
          <Flag className={cn("h-3.5 w-3.5", value > 0 && "fill-current", PRIORITY_STYLES[value])} />
          {!compact && <span className="text-xs">{PRIORITY_LABELS[value]}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {([3, 2, 1, 0] as Priority[]).map((p) => (
          <DropdownMenuItem key={p} onClick={() => onChange(p)} className="gap-2">
            <Flag className={cn("h-3.5 w-3.5", p > 0 && "fill-current", PRIORITY_STYLES[p])} />
            <span className={cn(value === p && "font-semibold")}>{PRIORITY_LABELS[p]}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function TagChips({
  tags,
  onRemove,
  onSelect,
  active,
}: {
  tags: string[]
  onRemove?: (tag: string) => void
  onSelect?: (tag: string) => void
  active?: string | null
}) {
  if (tags.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-1">
      {tags.map((tag) => (
        <span
          key={tag}
          onClick={onSelect ? () => onSelect(tag) : undefined}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] font-medium",
            active === tag
              ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
              : "bg-[var(--muted)] text-[var(--muted-foreground)]",
            onSelect && "cursor-pointer hover:border-[var(--ring)]"
          )}
        >
          {tag}
          {onRemove && (
            <button
              type="button"
              aria-label={`Remove tag ${tag}`}
              onClick={(e) => {
                e.stopPropagation()
                onRemove(tag)
              }}
              className="hover:text-[var(--destructive)]"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          )}
        </span>
      ))}
    </div>
  )
}

export function TagInput({
  tags,
  onChange,
}: {
  tags: string[]
  onChange: (tags: string[]) => void
}) {
  const [draft, setDraft] = useState("")

  const commit = () => {
    const tag = draft.trim().toLowerCase().replace(/\s+/g, "-").slice(0, 40)
    if (!tag || tags.includes(tag) || tags.length >= 10) {
      setDraft("")
      return
    }
    onChange([...tags, tag])
    setDraft("")
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <TagIcon className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted-foreground)]" />
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault()
              commit()
            } else if (e.key === "Backspace" && !draft && tags.length) {
              onChange(tags.slice(0, -1))
            }
          }}
          onBlur={commit}
          placeholder={tags.length >= 10 ? "Tag limit reached" : "Add a tag, press Enter"}
          disabled={tags.length >= 10}
          className="h-8 pl-8 text-xs"
          aria-label="Add a tag"
        />
      </div>
      <TagChips tags={tags} onRemove={(t) => onChange(tags.filter((x) => x !== t))} />
    </div>
  )
}
