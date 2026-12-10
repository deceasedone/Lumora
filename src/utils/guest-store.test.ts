import { beforeEach, describe, expect, it } from "vitest"

import { clearStoreByName, saveSessionDataIDB } from "@/utils/idb.util"
import * as guest from "@/utils/guest-store"
import type { SessionData } from "@/components/stopwatch"

beforeEach(async () => {
  await Promise.all(["guestTodos", "guestJournal", "session"].map((s) => clearStoreByName(s as never)))
})

describe("guest todos", () => {
  it("append to the end of their own day and list like the API", async () => {
    const a = await guest.createTodo({ task: "first", date: "2026-12-10" })
    const b = await guest.createTodo({ task: "second", date: "2026-12-10" })
    const other = await guest.createTodo({ task: "other day", date: "2026-12-09" })

    expect([a.position, b.position, other.position]).toEqual([1, 2, 1])
    const listed = await guest.listTodos()
    expect(listed.map((t) => t.task)).toEqual(["first", "second", "other day"])
  })

  it("timestamp completion and clear it again", async () => {
    const todo = await guest.createTodo({ task: "x", date: "2026-12-10" })
    const done = await guest.updateTodo(todo.id, { completed: true })
    expect(done.completed_at).not.toBeNull()
    const undone = await guest.updateTodo(todo.id, { completed: false })
    expect(undone.completed_at).toBeNull()
  })

  it("refuse to update a task that no longer exists", async () => {
    await expect(guest.updateTodo("local_missing", { task: "y" })).rejects.toThrow()
  })

  it("roll only unfinished earlier tasks forward", async () => {
    const old = await guest.createTodo({ task: "old", date: "2026-12-01" })
    const finished = await guest.createTodo({ task: "finished", date: "2026-12-01" })
    await guest.updateTodo(finished.id, { completed: true })
    await guest.createTodo({ task: "today", date: "2026-12-10" })

    expect(await guest.rolloverCount("2026-12-10")).toEqual({ count: 1 })
    const moved = await guest.rollover("2026-12-10")
    expect(moved.map((t) => t.id)).toEqual([old.id])
    expect((await guest.rolloverCount("2026-12-10")).count).toBe(0)
  })

  it("keep a manual order", async () => {
    const a = await guest.createTodo({ task: "a", date: "2026-12-10" })
    const b = await guest.createTodo({ task: "b", date: "2026-12-10" })
    await guest.reorderTodos([
      { id: b.id, position: 0 },
      { id: a.id, position: 1 },
    ])
    expect((await guest.listTodos()).map((t) => t.task)).toEqual(["b", "a"])
  })

  it("trim to the limits the API accepts", async () => {
    const todo = await guest.createTodo({
      task: "t".repeat(600),
      date: "2026-12-10",
      tags: Array.from({ length: 15 }, (_, i) => ` tag${i} `),
    })
    expect(todo.task).toHaveLength(500)
    expect(todo.tags).toHaveLength(10)
    expect(todo.tags[0]).toBe("tag0")
  })
})

describe("guest journal", () => {
  it("lists newest first and never saves an empty title", async () => {
    const first = await guest.createJournal("  ", "<p>one</p>")
    await new Promise((r) => setTimeout(r, 5))
    await guest.createJournal("Second", "<p>two</p>")

    expect(first.title).toBe("Untitled Entry")
    expect((await guest.listJournal()).map((j) => j.title)).toEqual(["Second", "Untitled Entry"])

    const edited = await guest.updateJournal(first.id, { content: "<p>edited</p>" })
    expect(edited.content).toBe("<p>edited</p>")
    expect(edited.updated_at >= edited.created_at).toBe(true)
  })
})

describe("guest stats", () => {
  const session = (date: string, minutes: number, pomodoros = 0): SessionData => ({
    id: `${date}-${minutes}`,
    mode: "pomodoro",
    date,
    startTime: 0,
    endTime: minutes * 60_000,
    actualFocusTime: minutes * 60_000,
    wasCompleted: true,
    completedFocusSession: pomodoros,
  })

  it("sum focus per day inside the window", async () => {
    const today = new Date()
    const key = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
    const longAgo = new Date(today)
    longAgo.setDate(longAgo.getDate() - 40)

    await saveSessionDataIDB(session(key(today), 25, 1))
    await saveSessionDataIDB(session(key(today), 50, 2))
    await saveSessionDataIDB(session(key(longAgo), 30))

    const rows = await guest.sessionSummary(30)
    expect(rows).toEqual([{ date: key(today), focus_ms: 75 * 60_000, sessions: 2, pomodoros: 3 }])
  })
})

describe("moving into an account", () => {
  it("reads everything and forgets only what was sent", async () => {
    const a = await guest.createTodo({ task: "a", date: "2026-12-10" })
    await guest.createTodo({ task: "b", date: "2026-12-10" })
    const entry = await guest.createJournal("Entry", "")

    const before = await guest.readGuestData()
    expect(before.todos).toHaveLength(2)
    expect(before.journal).toHaveLength(1)

    await guest.forgetGuestItems([a.id], [entry.id])
    const counts = await guest.countGuestData()
    expect(counts).toEqual({ todos: 1, journal: 0, sessions: 0 })
  })
})
