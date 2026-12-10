"use client"

import * as api from "@/utils/api"
import type { DailySummaryRow, Todo, TodoDraft, TodoPatch } from "@/utils/api"
import * as guest from "@/utils/guest-store"
import { nudgeGuest } from "@/utils/guest-nudge"
import { accountReady } from "@/utils/local-data"
import { getAuthStatus, whenAuthResolved } from "@/utils/session"

// One entry point for todos, journal and stats. Signed-in users go to the
// API; guests stay in this browser. Pages don't need to know which.

async function isGuest(): Promise<boolean> {
  await whenAuthResolved()
  if (getAuthStatus() !== "authed") return true
  await accountReady()
  return false
}

// ----- Todos -----

export async function getTodos(): Promise<Todo[]> {
  return (await isGuest()) ? guest.listTodos() : api.getTodos()
}

export async function createTodo(draft: TodoDraft): Promise<Todo> {
  if (!(await isGuest())) return api.createTodo(draft)
  const todo = await guest.createTodo(draft)
  nudgeGuest("todos")
  return todo
}

export async function updateTodo(id: string, patch: TodoPatch): Promise<Todo> {
  return (await isGuest()) ? guest.updateTodo(id, patch) : api.updateTodo(id, patch)
}

export async function deleteTodo(id: string): Promise<void> {
  if (await isGuest()) return guest.deleteTodo(id)
  await api.deleteTodo(id)
}

export async function reorderTodos(orderedIds: string[]): Promise<void> {
  const order = orderedIds.map((id, position) => ({ id, position }))
  if (await isGuest()) return guest.reorderTodos(order)
  await api.reorderTodos(order.map((o) => ({ id: Number(o.id), position: o.position })))
}

export async function getRolloverCount(before: string): Promise<{ count: number }> {
  return (await isGuest()) ? guest.rolloverCount(before) : api.getRolloverCount(before)
}

export async function rolloverTodos(to: string): Promise<Todo[]> {
  return (await isGuest()) ? guest.rollover(to) : api.rolloverTodos(to)
}

// ----- Journal (rows keep the API's snake_case shape) -----

export type JournalRow = guest.GuestJournalRow

export async function getJournalEntries(): Promise<JournalRow[]> {
  if (await isGuest()) return guest.listJournal()
  return (await api.getJournalEntries()) as unknown as JournalRow[]
}

export async function createJournalEntry(title: string, content: string): Promise<JournalRow> {
  if (!(await isGuest())) return (await api.createJournalEntry(title, content)) as unknown as JournalRow
  const row = await guest.createJournal(title, content)
  nudgeGuest("journal")
  return row
}

export async function updateJournalEntry(
  id: string,
  patch: { title?: string; content?: string }
): Promise<JournalRow> {
  if (!(await isGuest())) return (await api.updateJournalEntry(id, patch)) as unknown as JournalRow
  const row = await guest.updateJournal(id, patch)
  nudgeGuest("journal")
  return row
}

export async function deleteJournalEntry(id: string): Promise<void> {
  if (await isGuest()) return guest.deleteJournal(id)
  await api.deleteJournalEntry(id)
}

// ----- Stats -----

export async function getSessionSummary(days: number): Promise<DailySummaryRow[]> {
  return (await isGuest()) ? guest.sessionSummary(days) : api.getSessionSummary(days)
}
