"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ChevronLeft, Flame, Target, Timer, TrendingUp } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { LumoraLogo } from "@/components/lumora"
import { AllowGuest } from "@/components/require-auth"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDuration } from "@/lib/utils"
import { todayKey } from "@/lib/date"
import type { DailySummaryRow } from "@/utils/api"
import { getSessionSummary } from "@/utils/store"


const RANGES = [
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
] as const

type Row = { date: string; focusMs: number; sessions: number; pomodoros: number }

function fillGaps(rows: DailySummaryRow[], days: number): Row[] {
  const byDate = new Map(
    rows.map((r) => [
      r.date.slice(0, 10),
      { focusMs: Number(r.focus_ms) || 0, sessions: r.sessions, pomodoros: r.pomodoros },
    ])
  )
  const out: Row[] = []
  const cursor = new Date()
  cursor.setHours(0, 0, 0, 0)
  cursor.setDate(cursor.getDate() - (days - 1))

  for (let i = 0; i < days; i++) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`
    const hit = byDate.get(key)
    out.push({ date: key, focusMs: hit?.focusMs ?? 0, sessions: hit?.sessions ?? 0, pomodoros: hit?.pomodoros ?? 0 })
    cursor.setDate(cursor.getDate() + 1)
  }
  return out
}

function currentStreak(rows: Row[]): number {
  let streak = 0
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i].focusMs > 0) streak++
    else if (i !== rows.length - 1) break
    else continue // today not started yet doesn't break yesterday's streak
  }
  return streak
}

function StatTile({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Timer
  label: string
  value: string
  sub: string
}) {
  return (
    <div className="flex flex-col gap-1 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--card)] p-4">
      <div className="flex items-center gap-2 text-[var(--muted-foreground)]">
        <Icon className="h-4 w-4" />
        <span className="text-xs font-medium tracking-wide uppercase">{label}</span>
      </div>
      <span className="text-2xl font-bold tabular-nums text-[var(--card-foreground)]">{value}</span>
      <span className="text-xs text-[var(--muted-foreground)]">{sub}</span>
    </div>
  )
}

function StatsPage() {
  const [days, setDays] = useState<number>(30)
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    ;(async () => {
      try {
        const summary = await getSessionSummary(days)
        if (!cancelled) {
          setRows(fillGaps(summary, days))
          setError(null)
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Couldn't load your stats.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [days])

  const stats = useMemo(() => {
    const total = rows.reduce((s, r) => s + r.focusMs, 0)
    const activeDays = rows.filter((r) => r.focusMs > 0).length
    const today = rows.find((r) => r.date === todayKey())?.focusMs ?? 0
    const best = rows.reduce((m, r) => Math.max(m, r.focusMs), 0)
    return {
      total,
      today,
      best,
      streak: currentStreak(rows),
      average: activeDays ? total / activeDays : 0,
      pomodoros: rows.reduce((s, r) => s + r.pomodoros, 0),
      sessions: rows.reduce((s, r) => s + r.sessions, 0),
    }
  }, [rows])

  const chartData = rows.map((r) => ({
    date: r.date,
    hours: Number((r.focusMs / 3_600_000).toFixed(2)),
    label: new Date(r.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
  }))

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--foreground)]">
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--card)] px-4 sm:px-6">
        <Link href="/dashboard">
          <Button variant="ghost" size="icon" aria-label="Back to dashboard">
            <ChevronLeft className="h-5 w-5" />
          </Button>
        </Link>
        <LumoraLogo />
        <h1 className="text-xl font-semibold">Focus Stats</h1>
        <div className="ml-auto flex items-center gap-1">
          {RANGES.map((r) => (
            <Button
              key={r.days}
              size="sm"
              variant={days === r.days ? "default" : "ghost"}
              onClick={() => setDays(r.days)}
            >
              {r.label}
            </Button>
          ))}
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
        {error ? (
          <div className="rounded-[var(--radius)] border border-[var(--destructive)] bg-[var(--card)] p-6 text-center">
            <p className="text-sm">{error}</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatTile
                icon={Timer}
                label="Today"
                value={loading ? "—" : formatDuration(stats.today)}
                sub={stats.today > 0 ? "keep going" : "not started yet"}
              />
              <StatTile
                icon={TrendingUp}
                label={`Last ${days} days`}
                value={loading ? "—" : formatDuration(stats.total)}
                sub={`${stats.sessions} sessions`}
              />
              <StatTile
                icon={Flame}
                label="Streak"
                value={loading ? "—" : `${stats.streak}`}
                sub={stats.streak === 1 ? "day in a row" : "days in a row"}
              />
              <StatTile
                icon={Target}
                label="Best day"
                value={loading ? "—" : formatDuration(stats.best)}
                sub={`${stats.pomodoros} pomodoros done`}
              />
            </div>

            <section className="flex flex-col rounded-[var(--radius)] border border-[var(--border)] bg-[var(--card)] p-4">
              <h2 className="mb-4 text-sm font-semibold">Focus hours per day</h2>
              {loading ? (
                <div className="flex h-[300px] items-end gap-1.5 px-2 pb-6 sm:h-[360px]" aria-label="Loading your history">
                  {[38, 62, 25, 80, 45, 70, 30, 55, 90, 40, 65, 20, 50, 75].map((h, i) => (
                    <Skeleton key={i} className="flex-1 rounded-sm" style={{ height: `${h}%` }} />
                  ))}
                </div>
              ) : stats.total === 0 ? (
                <div className="flex h-[300px] flex-col items-center justify-center gap-2 text-center sm:h-[360px]">
                  <Timer className="h-10 w-10 text-[var(--muted-foreground)]" />
                  <p className="text-sm text-[var(--muted-foreground)]">
                    No focus sessions in this range yet.
                  </p>
                  <Link href="/dashboard">
                    <Button size="sm" variant="outline">Start a timer</Button>
                  </Link>
                </div>
              ) : (
                <div className="h-[300px] w-full sm:h-[360px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        stroke="var(--muted-foreground)"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        interval="preserveStartEnd"
                        minTickGap={24}
                      />
                      <YAxis
                        stroke="var(--muted-foreground)"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        width={52}
                        allowDecimals
                        tickFormatter={(v: number) => `${Number(v).toFixed(1)}h`}
                      />
                      <Tooltip
                        cursor={{ fill: "var(--accent)", opacity: 0.25 }}
                        contentStyle={{
                          background: "var(--popover)",
                          color: "var(--popover-foreground)",
                          border: "1px solid var(--border)",
                          borderRadius: "var(--radius)",
                          fontSize: 12,
                        }}
                        formatter={(v: number) => [`${v} h`, "Focus"]}
                      />
                      <Bar dataKey="hours" fill="var(--primary)" radius={[3, 3, 0, 0]} maxBarSize={38} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default function StatsPageRoute() {
  return (
    <AllowGuest>
      <StatsPage />
    </AllowGuest>
  )
}
