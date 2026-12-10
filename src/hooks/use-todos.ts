"use client"

import { useCallback, useEffect } from "react"
import { useAtom } from "jotai"
import { toast } from "sonner"

import { allTodosAtom, todosLoadedForAtom, todosLoadingAtom } from "@/context/data"
import { normalizeDateKey } from "@/lib/date"
import { useAuthStatus } from "@/components/require-auth"
import type { Todo, TodoDraft, TodoPatch } from "@/utils/api"
import { getCurrentUser } from "@/utils/session"
import {
  createTodo as apiCreate,
  deleteTodo as apiDelete,
  getTodos as apiGetAll,
  reorderTodos as apiReorder,
  updateTodo as apiUpdate,
} from "@/utils/store"

const normalize = (t: Todo): Todo => ({
  ...t,
  date: normalizeDateKey(t.date),
  tags: t.tags ?? [],
  priority: t.priority ?? 0,
})

const UNDO_MS = 5000
const pendingDeletes = new Map<string, { timer: number; commit: () => Promise<void> }>()

// Leaving the page ends the undo window; finish the deletes now.
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    for (const { timer, commit } of pendingDeletes.values()) {
      window.clearTimeout(timer)
      void commit()
    }
  })
}

// Single source of truth for todos across the dashboard widget and /todo.
export function useTodos() {
  const [todos, setTodos] = useAtom(allTodosAtom)
  const [loadedFor, setLoadedFor] = useAtom(todosLoadedForAtom)
  const [loading, setLoading] = useAtom(todosLoadingAtom)
  const authStatus = useAuthStatus()
  const owner =
    authStatus === "authed" ? getCurrentUser()?.id ?? "account" : authStatus === "anon" ? "guest" : null
  const loaded = loadedFor !== null

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      setTodos((await apiGetAll()).map(normalize))
      setLoadedFor(owner)
    } catch (error) {
      console.error("Failed to fetch todos", error)
      if (!loaded) toast.error("Couldn't load your tasks.")
    } finally {
      setLoading(false)
    }
  }, [setTodos, setLoadedFor, setLoading, loaded, owner])

  // Also reloads when a guest signs in, so their account's tasks replace the
  // browser-only list without a page reload.
  useEffect(() => {
    if (owner && loadedFor !== owner) void refresh()
  }, [owner, loadedFor, refresh])

  const addTodo = useCallback(
    async (draft: TodoDraft) => {
      const optimistic: Todo = {
        id: `pending_${crypto.randomUUID()}`,
        task: draft.task,
        date: draft.date,
        completed: false,
        priority: draft.priority ?? 0,
        tags: draft.tags ?? [],
        position: Number.MAX_SAFE_INTEGER,
        notes: draft.notes ?? null,
        due_time: draft.dueTime ?? null,
        completed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        user_id: "",
      }
      setTodos((prev) => [optimistic, ...prev])
      try {
        const saved = normalize(await apiCreate(draft))
        setTodos((prev) => prev.map((t) => (t.id === optimistic.id ? saved : t)))
        return saved
      } catch (error) {
        console.error("Failed to add todo", error)
        setTodos((prev) => prev.filter((t) => t.id !== optimistic.id))
        toast.error("Couldn't add that task.")
        return null
      }
    },
    [setTodos]
  )

  const patchTodo = useCallback(
    async (id: string, updates: TodoPatch) => {
      let previous: Todo | undefined
      setTodos((prev) => {
        previous = prev.find((t) => t.id === id)
        return prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
      })
      try {
        const saved = normalize(await apiUpdate(id, updates))
        setTodos((prev) => prev.map((t) => (t.id === id ? saved : t)))
      } catch (error) {
        console.error("Failed to update todo", error)
        if (previous) setTodos((prev) => prev.map((t) => (t.id === id ? previous! : t)))
        toast.error("Couldn't save that change.")
      }
    },
    [setTodos]
  )

  // Deleting waits out a short undo window before it reaches storage.
  const removeTodo = useCallback(
    async (id: string) => {
      const index = todos.findIndex((t) => t.id === id)
      const removed = todos[index]
      if (!removed) return
      setTodos((prev) => prev.filter((t) => t.id !== id))

      const restore = () =>
        setTodos((prev) =>
          prev.some((t) => t.id === id) ? prev : [...prev.slice(0, index), removed, ...prev.slice(index)]
        )

      const commit = async () => {
        pendingDeletes.delete(id)
        try {
          await apiDelete(id)
        } catch (error) {
          console.error("Failed to delete todo", error)
          restore()
          toast.error("Couldn't delete that task.")
        }
      }

      const timer = window.setTimeout(() => void commit(), UNDO_MS)
      pendingDeletes.set(id, { timer, commit })

      toast("Task deleted", {
        duration: UNDO_MS,
        action: {
          label: "Undo",
          onClick: () => {
            window.clearTimeout(timer)
            pendingDeletes.delete(id)
            restore()
          },
        },
      })
    },
    [todos, setTodos]
  )

  // Applies a new manual order to one day, optimistically then on the server.
  const reorder = useCallback(
    async (orderedIds: string[]) => {
      const positions = new Map(orderedIds.map((id, i) => [id, i]))
      let previous: Todo[] = []
      setTodos((prev) => {
        previous = prev
        return prev.map((t) => (positions.has(t.id) ? { ...t, position: positions.get(t.id)! } : t))
      })
      try {
        await apiReorder(orderedIds)
      } catch (error) {
        console.error("Failed to reorder todos", error)
        setTodos(previous)
        toast.error("Couldn't save the new order.")
      }
    },
    [setTodos]
  )

  return {
    todos,
    loading: loading && !loaded,
    addTodo,
    patchTodo,
    removeTodo,
    reorder,
    refresh,
    setTodos,
  }
}
