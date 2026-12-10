"use client"

import { toDateKey } from "@/lib/date"
import type { DailySummaryRow, Todo, TodoDraft, TodoPatch } from "@/utils/api"
import { getDB, getSavedSessionDataIDB } from "@/utils/idb.util"
import { markGuestOwner } from "@/utils/local-owner"

// Browser-only storage for visitors without an account. Rows mirror what the
// API returns, so pages render them the same way and they import cleanly.

export interface GuestJournalRow {
  id: string
  title: string
  content: string
  created_at: string
  updated_at: string
}

const TODOS = "guestTodos" as const
const JOURNAL = "guestJournal" as const

// Same limits the API enforces, so an import never bounces.
const LIMITS = { task: 500, notes: 5000, tag: 40, tags: 10, title: 200, content: 200000 }

const now = () => new Date().toISOString()
const newId = () => `local_${crypto.randomUUID()}`

class NotFound extends Error {}

async function readAll<T>(store: typeof TODOS | typeof JOURNAL): Promise<T[]> {
  return ((await getDB()).getAll(store)) as Promise<T[]>
}

async function write(store: typeof TODOS | typeof JOURNAL, row: { id: string }) {
  await (await getDB()).put(store, row, row.id)
  markGuestOwner()
  void askToKeepStorage()
}

let askedToKeep = false

// Without this the browser may evict a guest's data under storage pressure.
async function askToKeepStorage() {
  if (askedToKeep || typeof navigator === "undefined" || !navigator.storage?.persist) return
  askedToKeep = true
  try {
    if (!(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    // Not granted; the data is still saved, just evictable.
  }
}

const cleanTags = (tags: string[] | undefined) =>
  (tags ?? [])
    .map((t) => t.trim().slice(0, LIMITS.tag))
    .filter(Boolean)
    .slice(0, LIMITS.tags)

// ----- Todos -----

export async function listTodos(): Promise<Todo[]> {
  const rows = await readAll<Todo>(TODOS)
  return rows.sort(
    (a, b) =>
      (b.date || "").localeCompare(a.date || "") ||
      a.position - b.position ||
      b.created_at.localeCompare(a.created_at)
  )
}

export async function createTodo(draft: TodoDraft): Promise<Todo> {
  const rows = await readAll<Todo>(TODOS)
  const sameDay = rows.filter((t) => (t.date || null) === (draft.date || null))
  const stamp = now()
  const todo: Todo = {
    id: newId(),
    task: draft.task.trim().slice(0, LIMITS.task),
    completed: false,
    date: draft.date,
    priority: draft.priority ?? 0,
    tags: cleanTags(draft.tags),
    position: sameDay.reduce((max, t) => Math.max(max, t.position), 0) + 1,
    notes: draft.notes?.slice(0, LIMITS.notes) ?? null,
    due_time: draft.dueTime ?? null,
    completed_at: null,
    created_at: stamp,
    updated_at: stamp,
    user_id: "guest",
  }
  await write(TODOS, todo)
  return todo
}

export async function updateTodo(id: string, patch: TodoPatch): Promise<Todo> {
  const current = (await (await getDB()).get(TODOS, id)) as Todo | undefined
  if (!current) throw new NotFound("That task no longer exists.")

  const next: Todo = { ...current, updated_at: now() }
  if (patch.task !== undefined) next.task = patch.task.trim().slice(0, LIMITS.task)
  if (patch.date !== undefined) next.date = patch.date
  if (patch.priority !== undefined) next.priority = patch.priority
  if (patch.tags !== undefined) next.tags = cleanTags(patch.tags)
  if (patch.notes !== undefined) next.notes = patch.notes?.slice(0, LIMITS.notes) ?? null
  if (patch.dueTime !== undefined) next.due_time = patch.dueTime
  if (patch.position !== undefined) next.position = patch.position
  if (patch.completed !== undefined) {
    next.completed = patch.completed
    next.completed_at = patch.completed ? now() : null
  }
  await write(TODOS, next)
  return next
}

export async function deleteTodo(id: string): Promise<void> {
  await (await getDB()).delete(TODOS, id)
}

export async function reorderTodos(order: { id: string; position: number }[]): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(TODOS, "readwrite")
  for (const { id, position } of order) {
    const row = (await tx.store.get(id)) as Todo | undefined
    if (row) await tx.store.put({ ...row, position }, id)
  }
  await tx.done
}

const isLeftBehind = (t: Todo, before: string) => !t.completed && !!t.date && t.date < before

export async function rolloverCount(before: string): Promise<{ count: number }> {
  const rows = await readAll<Todo>(TODOS)
  return { count: rows.filter((t) => isLeftBehind(t, before)).length }
}

export async function rollover(to: string): Promise<Todo[]> {
  const moved = (await readAll<Todo>(TODOS))
    .filter((t) => isLeftBehind(t, to))
    .map((t) => ({ ...t, date: to, updated_at: now() }))
  const db = await getDB()
  const tx = db.transaction(TODOS, "readwrite")
  for (const t of moved) await tx.store.put(t, t.id)
  await tx.done
  return moved
}

// ----- Journal -----

export async function listJournal(): Promise<GuestJournalRow[]> {
  const rows = await readAll<GuestJournalRow>(JOURNAL)
  return rows.sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function createJournal(title: string, content: string): Promise<GuestJournalRow> {
  const stamp = now()
  const row: GuestJournalRow = {
    id: newId(),
    title: title.trim().slice(0, LIMITS.title) || "Untitled Entry",
    content: content.slice(0, LIMITS.content),
    created_at: stamp,
    updated_at: stamp,
  }
  await write(JOURNAL, row)
  return row
}

export async function updateJournal(
  id: string,
  patch: { title?: string; content?: string }
): Promise<GuestJournalRow> {
  const current = (await (await getDB()).get(JOURNAL, id)) as GuestJournalRow | undefined
  if (!current) throw new NotFound("That entry no longer exists.")
  const next: GuestJournalRow = { ...current, updated_at: now() }
  if (patch.title !== undefined) next.title = patch.title.trim().slice(0, LIMITS.title) || "Untitled Entry"
  if (patch.content !== undefined) next.content = patch.content.slice(0, LIMITS.content)
  await write(JOURNAL, next)
  return next
}

export async function deleteJournal(id: string): Promise<void> {
  await (await getDB()).delete(JOURNAL, id)
}

// ----- Stats -----

// Same shape as GET /sessions/summary, built from this browser's sessions.
export async function sessionSummary(days: number): Promise<DailySummaryRow[]> {
  const from = new Date()
  from.setDate(from.getDate() - (days - 1))
  const fromKey = toDateKey(from)

  const byDay = new Map<string, DailySummaryRow>()
  for (const s of await getSavedSessionDataIDB()) {
    if (!s.date || s.date < fromKey) continue
    const row = byDay.get(s.date) ?? { date: s.date, focus_ms: 0, sessions: 0, pomodoros: 0 }
    row.focus_ms = Number(row.focus_ms) + Math.max(0, Math.round(s.actualFocusTime || 0))
    row.sessions += 1
    row.pomodoros += s.completedFocusSession ?? 0
    byDay.set(s.date, row)
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date))
}

// ----- Moving into an account -----

export async function readGuestData() {
  const [todos, journal] = await Promise.all([readAll<Todo>(TODOS), readAll<GuestJournalRow>(JOURNAL)])
  return { todos, journal }
}

export async function forgetGuestItems(todoIds: string[], journalIds: string[]) {
  const db = await getDB()
  const tx = db.transaction([TODOS, JOURNAL], "readwrite")
  await Promise.all([
    ...todoIds.map((id) => tx.objectStore(TODOS).delete(id)),
    ...journalIds.map((id) => tx.objectStore(JOURNAL).delete(id)),
    tx.done,
  ])
}

export async function countGuestData() {
  const db = await getDB()
  const [todos, journal, sessions] = await Promise.all([
    db.count(TODOS),
    db.count(JOURNAL),
    getSavedSessionDataIDB().then((s) => s.length),
  ])
  return { todos, journal, sessions }
}
