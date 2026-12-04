import { CheckCircle2, Flame, Plus } from "lucide-react";
import type { ActivityType, FitnessStats, Workout } from "@/domain/types";
import { getTodaySummary } from "@/domain/stats";
import { formatDistanceKm } from "@/domain/stride";
import { todayKey } from "@/lib/dates";
import { formatNumber } from "@/lib/utils";
import { ACTIVITY_META, ACTIVITY_ORDER } from "@/components/workout/activity";
import { cn } from "@/lib/utils";

interface TodayDirectiveProps {
  workouts: Workout[];
  stats: FitnessStats;
  onQuickAdd: (type: ActivityType) => void;
  className?: string;
}

export function TodayDirective({ workouts, stats, onQuickAdd, className }: TodayDirectiveProps) {
  const today = getTodaySummary(workouts, todayKey());

  return (
    <div className={cn("panel relative overflow-hidden p-4 sm:p-5", className)}>
      <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-orange-500/[0.08] blur-3xl" />
      <div className="panel-inner">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Today&apos;s Directive</p>
            <p className="mt-1 text-[11px] text-mist">
              {today.active ? "Activity detected. Streak protected." : "No activity recorded yet."}
            </p>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.12em]",
              today.active
                ? "border-emerald-400/25 bg-emerald-400/[0.07] text-emerald-300"
                : "border-amber-400/25 bg-amber-400/[0.07] text-amber-300",
            )}
          >
            {today.active ? <CheckCircle2 className="h-3 w-3" /> : <Flame className="h-3 w-3" />}
            {today.active ? "Active" : "Pending"}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <DayMetric label="Pushups" value={formatNumber(today.pushups)} color="#38BDF8" />
          <DayMetric label="Pullups" value={formatNumber(today.pullups)} color="#A78BFA" />
          <DayMetric label="Gym" value={today.gymSessions > 0 ? "1 day" : "—"} color="#22C55E" />
          <DayMetric
            label="Distance"
            value={today.distanceKm > 0 ? formatDistanceKm(today.distanceKm) : "—"}
            color="#F97316"
          />
        </div>

        <div className="mt-4 flex items-center justify-between rounded-lg border border-orange-400/15 bg-orange-400/[0.04] px-3 py-2">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-orange-400" />
            <div>
              <p className="text-[10px] uppercase tracking-[0.13em] text-orange-200/60">Current streak</p>
              <p className="font-display text-sm font-semibold text-orange-100">{stats.currentStreak} days</p>
            </div>
          </div>
          <p className="text-right text-[9px] uppercase tracking-[0.1em] text-mist/45">
            Best {stats.longestStreak}d
          </p>
        </div>

        <p className="mt-4 text-[9px] font-medium uppercase tracking-[0.16em] text-mist/50">
          Quick log
        </p>
        <div className="mt-2 space-y-1.5">
          {ACTIVITY_ORDER.map((type) => {
            const meta = ACTIVITY_META[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => onQuickAdd(type)}
                className="focus-ring group flex w-full items-center gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-left transition hover:border-white/15 hover:bg-white/[0.045]"
              >
                <span
                  className="grid h-7 w-7 place-items-center rounded-md border"
                  style={{ borderColor: `${meta.color}2b`, background: `${meta.color}0d`, color: meta.color }}
                >
                  <meta.icon className="h-3.5 w-3.5" />
                </span>
                <span className="flex-1 text-[11px] font-medium text-ice">{meta.label}</span>
                <Plus className="h-3.5 w-3.5 text-mist/50 transition group-hover:text-cyan" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DayMetric({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-black/15 px-2 py-2.5 text-center">
      <p className="font-display text-sm font-semibold" style={{ color }}>
        {value}
      </p>
      <p className="mt-0.5 text-[8px] uppercase tracking-[0.12em] text-mist/50">{label}</p>
    </div>
  );
}
