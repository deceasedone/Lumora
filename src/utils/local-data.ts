"use client"

import { toast } from "sonner"

import { importGuestData, logout, logoutEverywhere, type ImportPayload } from "@/utils/api"
import { forgetGuestItems, readGuestData, type GuestJournalRow } from "@/utils/guest-store"
import { clearStoreByName, STORES } from "@/utils/idb.util"
import { clearLocalOwner, getLocalOwner, setLocalOwner } from "@/utils/local-owner"
import { getCurrentUser } from "@/utils/session"
import type { Todo } from "@/utils/api"

export { getLocalOwner }

export async function wipeLocalData() {
  await Promise.all(STORES.map((store) => clearStoreByName(store)))
  clearLocalOwner()
}

/**
 * Marks local data as belonging to `userId`. Returns true when it belonged to
 * a different account and was wiped, in which case the caller must reload so
 * nothing from the previous account stays in memory either.
 */
export async function adoptLocalData(userId: string): Promise<boolean> {
  const owner = getLocalOwner()
  if (owner === userId) return false

  if (owner && owner !== "guest") {
    await wipeLocalData()
    setLocalOwner(userId)
    return true
  }

  // Unowned (installs from before this existed) or guest data: keep it.
  setLocalOwner(userId)
  return false
}

// Requests stay under the API's 1 MB body limit.
const BATCH_BYTES = 800_000
const encoder = new TextEncoder()
const sizeOf = (value: unknown) => encoder.encode(JSON.stringify(value)).length

const toImportTodo = (t: Todo): ImportPayload["todos"][number] => ({
  task: t.task.trim().slice(0, 500) || "Untitled task",
  date: /^\d{4}-\d{2}-\d{2}$/.test(t.date || "") ? t.date : null,
  completed: !!t.completed,
  priority: t.priority ?? 0,
  tags: t.tags ?? [],
  notes: t.notes ?? null,
  dueTime: t.due_time ? t.due_time.slice(0, 5) : null,
  position: Math.max(0, Math.min(100000, Math.round(t.position || 0))),
  completedAt: t.completed_at,
  createdAt: t.created_at,
})

const toImportEntry = (j: GuestJournalRow): ImportPayload["journal"][number] => ({
  title: j.title.trim().slice(0, 200) || "Untitled Entry",
  content: j.content ?? "",
  createdAt: j.created_at,
  updatedAt: j.updated_at,
})

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

// Sends what a guest made on this browser to the account they just signed in
// to. Each batch is forgotten locally only after the server has stored it.
async function claimGuestData() {
  const { todos, journal } = await readGuestData()
  if (!todos.length && !journal.length) return

  const items = [
    ...todos.map((t) => ({ kind: "todo" as const, id: t.id, body: toImportTodo(t) })),
    ...journal.map((j) => ({ kind: "journal" as const, id: j.id, body: toImportEntry(j) })),
  ]

  let moved = { todos: 0, journal: 0 }
  let batch: typeof items = []
  let bytes = 0

  const flush = async () => {
    if (!batch.length) return
    const sent = batch
    batch = []
    bytes = 0
    const result = await importGuestData({
      todos: sent.flatMap((i) => (i.kind === "todo" ? [i.body] : [])),
      journal: sent.flatMap((i) => (i.kind === "journal" ? [i.body] : [])),
    })
    await forgetGuestItems(
      sent.filter((i) => i.kind === "todo").map((i) => i.id),
      sent.filter((i) => i.kind === "journal").map((i) => i.id)
    )
    moved = { todos: moved.todos + result.todos, journal: moved.journal + result.journal }
  }

  for (const item of items) {
    const size = sizeOf(item.body)
    if (batch.length && (bytes + size > BATCH_BYTES || batch.length >= 200)) await flush()
    batch.push(item)
    bytes += size
  }
  await flush()

  const parts = [
    moved.todos ? plural(moved.todos, "task", "tasks") : "",
    moved.journal ? plural(moved.journal, "journal entry", "journal entries") : "",
  ].filter(Boolean)
  if (parts.length) toast.success(`Saved ${parts.join(" and ")} from this browser to your account`)
}

async function prepareAccount(userId: string): Promise<void> {
  if (await adoptLocalData(userId)) {
    window.location.reload()
    return new Promise<void>(() => {})
  }
  try {
    await claimGuestData()
  } catch (error) {
    // Left in the browser; the next visit tries again.
    console.warn("Couldn't move this browser's guest data to the account yet.", error)
  }
}

let prepared: { userId: string; done: Promise<void> } | null = null

/**
 * Resolves once local data is safe to mix with the signed-in account: data
 * from another account is gone and anything made as a guest has been moved
 * in. Account reads wait on this so they include the moved items.
 */
export function accountReady(): Promise<void> {
  const user = getCurrentUser()
  if (!user) return Promise.resolve()
  if (prepared?.userId !== user.id) prepared = { userId: user.id, done: prepareAccount(user.id) }
  return prepared.done
}

// Every sign-out goes through here. A hard navigation drops all in-memory
// state, so the next account to sign in starts clean.
export async function signOut(options: { everywhere?: boolean } = {}) {
  await (options.everywhere ? logoutEverywhere() : logout())
  await wipeLocalData()
  window.location.assign("/auth")
}
