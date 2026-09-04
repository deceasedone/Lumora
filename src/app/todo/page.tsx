"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  Edit2,
  PlusCircle,
  Save,
  Trash2,
  X,
} from "lucide-react"
import { DayPicker } from "react-day-picker"
import "react-day-picker/dist/style.css"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { LumoraLogo } from "@/components/lumora"
import { RequireAuth } from "@/components/require-auth"
import { PriorityFlag, PriorityPicker, TagChips, TagInput } from "@/components/todo-meta"
import "@/styles/themes.css"
import { getRolloverCount, rolloverTodos, type Priority, type Todo } from "@/utils/api"
import { useTodos } from "@/hooks/use-todos"
import { toDateKey, fromDateKey, todayKey } from "@/lib/date"
import { cn } from "@/lib/utils"

function TodosPage() {
  const { todos, loading, addTodo, patchTodo, removeTodo, reorder, setTodos } = useTodos()

  const [selectedDay, setSelectedDay] = useState<Date | undefined>(new Date())
  const [newTodoText, setNewTodoText] = useState("")
  const [newPriority, setNewPriority] = useState<Priority>(0)
  const [newTags, setNewTags] = useState<string[]>([])
  const [editingTodo, setEditingTodo] = useState<string | null>(null)
  const [editText, setEditText] = useState("")
  const [showAddForm, setShowAddForm] = useState(false)
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [sortMode, setSortMode] = useState<"manual" | "priority">("manual")
  const [rollover, setRollover] = useState(0)

  const selectedDayString = toDateKey(selectedDay)

  const dayTodos = useMemo(() => {
    const rows = todos.filter((t) => t.date === selectedDayString)
    const sorted =
      sortMode === "priority"
        ? [...rows].sort((a, b) => b.priority - a.priority || a.position - b.position)
        : [...rows].sort((a, b) => a.position - b.position)
    return tagFilter ? sorted.filter((t) => t.tags.includes(tagFilter)) : sorted
  }, [todos, selectedDayString, sortMode, tagFilter])

  const allTags = useMemo(
    () => Array.from(new Set(todos.flatMap((t) => t.tags))).sort(),
    [todos]
  )

  const eventDays = useMemo(
    () => todos.map((t) => fromDateKey(t.date)).filter((d): d is Date => d !== null),
    [todos]
  )

  const doneCount = dayTodos.filter((t) => t.completed).length

  // Unfinished tasks from earlier days would otherwise just disappear from view.
  useEffect(() => {
    ;(async () => {
      try {
        const { count } = await getRolloverCount(todayKey())
        setRollover(count)
      } catch {
        // Non-critical; the banner simply stays hidden.
      }
    })()
  }, [todos.length])

  const handleRollover = async () => {
    try {
      const moved = await rolloverTodos(todayKey())
      const movedIds = new Set(moved.map((m) => m.id))
      setTodos((prev) => prev.map((t) => (movedIds.has(t.id) ? { ...t, date: todayKey() } : t)))
      setRollover(0)
      toast.success(`Moved ${moved.length} task${moved.length === 1 ? "" : "s"} to today`)
    } catch {
      toast.error("Couldn't move those tasks.")
    }
  }

  const addTodoHandler = async () => {
    if (!newTodoText.trim() || !selectedDay) return
    await addTodo({
      task: newTodoText.trim(),
      date: toDateKey(selectedDay),
      priority: newPriority,
      tags: newTags,
    })
    setNewTodoText("")
    setNewPriority(0)
    setNewTags([])
    setShowAddForm(false)
  }

  const toggleTodo = async (todo: Todo) => patchTodo(todo.id, { completed: !todo.completed })

  const saveEdit = async (id: string) => {
    if (!editText.trim()) return
    await patchTodo(id, { task: editText.trim() })
    setEditingTodo(null)
    setEditText("")
  }

  const move = (index: number, direction: -1 | 1) => {
    const next = [...dayTodos]
    const target = index + direction
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    void reorder(next.map((t) => t.id))
  }

  const startEditing = (todo: Todo) => {
    setEditingTodo(todo.id)
    setEditText(todo.task)
  }
  const cancelEdit = () => {
    setEditingTodo(null)
    setEditText("")
  }
  const handleKeyPress = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      action()
    }
  }

  return (
    <div className="flex h-screen flex-col bg-[var(--background)] text-[var(--foreground)]">
      <header className="flex h-16 shrink-0 items-center border-b border-[var(--border)] bg-[var(--card)] px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <Link href="/dashboard">
            <Button variant="ghost" size="icon" aria-label="Back to dashboard">
              <ChevronLeft className="h-5 w-5" />
            </Button>
          </Link>
          <LumoraLogo />
          <h1 className="text-xl font-semibold">Todo Calendar</h1>
        </div>
        <div className="ml-auto text-sm text-[var(--muted-foreground)]">{todos.length} total tasks</div>
      </header>

      <main className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-4 sm:p-6 md:grid-cols-3">
        <div className="flex flex-col gap-4 md:col-span-2">
          {rollover > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--card)] p-3">
              <span className="text-sm">
                <strong>{rollover}</strong> unfinished task{rollover === 1 ? "" : "s"} from earlier days.
              </span>
              <Button size="sm" variant="outline" onClick={handleRollover} className="ml-auto">
                Move to today
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setRollover(0)}>
                Dismiss
              </Button>
            </div>
          )}

          <div className="flex flex-1 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
            <DayPicker
              mode="single"
              selected={selectedDay}
              onSelect={setSelectedDay}
              modifiers={{ events: eventDays }}
              modifiersClassNames={{ events: "rdp-day_event" }}
              classNames={{
                root: "text-[var(--foreground)] rdp-root",
                month: "flex flex-col gap-3",
                month_caption: "flex justify-center items-center h-10 mb-2",
                caption_label: "text-base font-semibold",
                nav: "flex items-center justify-between absolute inset-x-0 top-0 h-10 px-1",
                button_previous:
                  "h-8 w-8 rounded-md border border-[var(--border)] flex items-center justify-center hover:bg-[var(--accent)] hover:border-[var(--ring)] transition-colors",
                button_next:
                  "h-8 w-8 rounded-md border border-[var(--border)] flex items-center justify-center hover:bg-[var(--accent)] hover:border-[var(--ring)] transition-colors",
                chevron: "fill-[var(--foreground)] h-4 w-4",
                weekdays: "flex",
                weekday:
                  "text-[var(--muted-foreground)] text-xs font-medium uppercase tracking-wide w-10 md:w-12 text-center",
                week: "flex w-full mt-1",
                day: "w-10 h-10 md:w-12 md:h-12 flex items-center justify-center p-0",
                day_button:
                  "w-9 h-9 md:w-11 md:h-11 rounded-lg text-sm transition-all duration-150 hover:bg-[var(--accent)] hover:scale-105 cursor-pointer",
                selected:
                  "!bg-[var(--primary)] !text-[var(--primary-foreground)] font-semibold hover:!bg-[var(--primary)]",
                today: "border border-[var(--ring)] font-semibold",
                outside: "text-[var(--muted-foreground)] opacity-40",
                disabled: "text-[var(--muted-foreground)] opacity-30 cursor-not-allowed",
              }}
              className="m-auto"
            />
          </div>

          {allTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--card)] p-3">
              <span className="text-xs font-medium tracking-wide text-[var(--muted-foreground)] uppercase">
                Tags
              </span>
              <TagChips tags={allTags} active={tagFilter} onSelect={(t) => setTagFilter(tagFilter === t ? null : t)} />
              {tagFilter && (
                <Button size="sm" variant="ghost" onClick={() => setTagFilter(null)} className="h-6 px-2 text-xs">
                  Clear
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
            <h2 className="truncate text-lg font-semibold">
              {selectedDayString === todayKey() ? "Today" : selectedDayString || "…"}
            </h2>
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-sm tabular-nums text-[var(--muted-foreground)]">
                {doneCount}/{dayTodos.length}
              </span>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                title={sortMode === "manual" ? "Sort by priority" : "Use manual order"}
                aria-label={sortMode === "manual" ? "Sort by priority" : "Use manual order"}
                onClick={() => setSortMode(sortMode === "manual" ? "priority" : "manual")}
              >
                <ArrowDownUp className={cn("h-4 w-4", sortMode === "priority" && "text-[var(--primary)]")} />
              </Button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto">
            {loading ? (
              <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">Loading tasks…</p>
            ) : dayTodos.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">
                {tagFilter ? `No tasks tagged "${tagFilter}" on this day.` : "No tasks for this day."}
              </p>
            ) : (
              dayTodos.map((todo, index) => (
                <div key={todo.id} className="group rounded-md border border-[var(--border)] p-3">
                  {editingTodo === todo.id ? (
                    <div className="space-y-2">
                      <Textarea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => handleKeyPress(e, () => saveEdit(todo.id))}
                        className="min-h-[60px] resize-none"
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => saveEdit(todo.id)} className="flex-1">
                          <Save className="mr-1 h-3 w-3" /> Save
                        </Button>
                        <Button size="sm" variant="outline" onClick={cancelEdit} className="flex-1">
                          <X className="mr-1 h-3 w-3" /> Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <Checkbox
                        checked={todo.completed}
                        onCheckedChange={() => toggleTodo(todo)}
                        aria-label={`Mark "${todo.task}" ${todo.completed ? "incomplete" : "complete"}`}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p
                          className={cn(
                            "text-sm break-words",
                            todo.completed
                              ? "text-[var(--muted-foreground)] line-through"
                              : "text-[var(--foreground)]"
                          )}
                        >
                          {todo.task}
                        </p>
                        {(todo.priority > 0 || todo.tags.length > 0) && (
                          <div className="flex flex-wrap items-center gap-2">
                            <PriorityFlag value={todo.priority} />
                            <TagChips tags={todo.tags} onSelect={setTagFilter} active={tagFilter} />
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                        {sortMode === "manual" && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => move(index, -1)}
                              disabled={index === 0}
                              className="h-7 w-7 p-0"
                              aria-label="Move up"
                            >
                              <ChevronUp className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => move(index, 1)}
                              disabled={index === dayTodos.length - 1}
                              className="h-7 w-7 p-0"
                              aria-label="Move down"
                            >
                              <ChevronDown className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                        <PriorityPicker
                          compact
                          value={todo.priority}
                          onChange={(p) => patchTodo(todo.id, { priority: p })}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => startEditing(todo)}
                          className="h-7 w-7 p-0"
                          aria-label="Edit task"
                        >
                          <Edit2 className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => removeTodo(todo.id)}
                          className="h-7 w-7 p-0 text-[var(--destructive)]"
                          aria-label="Delete task"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {showAddForm ? (
            <div className="space-y-3 border-t border-[var(--border)] pt-4">
              <Textarea
                value={newTodoText}
                onChange={(e) => setNewTodoText(e.target.value)}
                onKeyDown={(e) => handleKeyPress(e, addTodoHandler)}
                placeholder="What needs doing?"
                className="min-h-[60px] resize-none"
                autoFocus
              />
              <div className="flex items-center gap-2">
                <PriorityPicker value={newPriority} onChange={setNewPriority} />
              </div>
              <TagInput tags={newTags} onChange={setNewTags} />
              <div className="flex gap-2">
                <Button onClick={addTodoHandler} className="flex-1" disabled={!newTodoText.trim()}>
                  <PlusCircle className="mr-2 h-4 w-4" /> Add Task
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowAddForm(false)
                    setNewTodoText("")
                    setNewPriority(0)
                    setNewTags([])
                  }}
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => setShowAddForm(true)}
              disabled={!selectedDay}
            >
              <PlusCircle className="h-4 w-4" /> Add New Task
            </Button>
          )}
        </div>
      </main>
    </div>
  )
}

export default function TodosPageRoute() {
  return (
    <RequireAuth>
      <TodosPage />
    </RequireAuth>
  )
}
