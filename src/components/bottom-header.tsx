"use client"

import { useAtomValue } from "jotai"
import { dailyGoalAtom } from "@/context/data"
import { DailyGoalDrawerTrigger } from "./overlay"
import { DaylightWidget } from "./dashboard-widgets/daylight-widget"
import { YearWidget } from "./dashboard-widgets/year-widget"
import { WorldClockWidget } from "./dashboard-widgets/world-clock-widget"
import { Sparkles } from "lucide-react"
import { useShimeji } from "./shimeji/ShimejiSpec"

export function BottomHeader() {
  const dailyGoal = useAtomValue(dailyGoalAtom)
  const { summon, count } = useShimeji()

  return (
    <div className="relative flex w-full flex-col justify-center h-[140px]"> {/* Fixed height prevents player shrinkage */}
      <div className="flex w-full items-center gap-4 h-full">
        {/* 1–3. Daylight, Year, and World Clock */}
        <div className="flex flex-1 items-stretch gap-3 h-full min-w-0">
          <div className="flex-1 min-w-0">
            <DaylightWidget />
          </div>
          {/* Too cramped beside the player in a half-width window; back from 1024px. */}
          <div className="flex-1 min-w-0 md:max-lg:hidden">
            <YearWidget />
          </div>
          <WorldClockWidget />
        </div>
        {/* 4. Right Side Cluster: Goal Ring + Tiny Summon Button */}
        <div className="flex h-full flex-col items-center justify-center ml-auto pr-2 sm:pr-4 shrink-0 pl-2">
          
          {/* Daily Goal Ring */}
          {dailyGoal > 0 && (
            <div className="mb-1">
              <DailyGoalDrawerTrigger />
            </div>
          )}

          {/* Tiny Summon Button below the ring */}
          <button
            onClick={() => summon()}
            className="group flex items-center justify-center transition-transform hover:scale-110 outline-none"
            title={`Summon random companion${count > 0 ? ` (${count} active)` : ""}`}
            aria-label="Summon random companion"
          >
            <div className="h-6 w-6 sm:h-7 sm:w-7 rounded-full bg-[var(--background)] border border-[var(--border)] flex items-center justify-center shadow-sm group-hover:border-[var(--primary)] group-hover:bg-[var(--primary)]/10 transition-colors">
              <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--primary)] opacity-70 group-hover:opacity-100 transition-opacity" />
            </div>
          </button>
          
        </div>
      </div>
    </div>
  )
}