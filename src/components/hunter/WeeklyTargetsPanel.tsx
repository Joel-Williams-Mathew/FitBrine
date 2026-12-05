import { Link } from "react-router-dom";
import { ChevronRight, Target } from "lucide-react";
import type { WeeklyTargets, Workout } from "@/domain/types";
import { activeWeeklyTargets, weekWindow } from "@/domain/weekly";
import { formatDateKeyShort } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { ProgressRing } from "@/components/ui/ProgressRing";

interface WeeklyTargetsPanelProps {
  targets: WeeklyTargets;
  workouts: Workout[];
  className?: string;
}

function formatValue(value: number, isDistance: boolean): string {
  if (!isDistance) return String(Math.round(value));
  return String(Number(value.toFixed(1)));
}

export function WeeklyTargetsPanel({ targets, workouts, className }: WeeklyTargetsPanelProps) {
  const entries = activeWeeklyTargets(workouts, targets);
  const { start, end } = weekWindow();

  return (
    <div className={cn("panel relative overflow-hidden p-4 sm:p-5", className)}>
      <div className="pointer-events-none absolute -left-16 -top-16 h-40 w-40 rounded-full bg-cyan/[0.06] blur-3xl" />
      <div className="panel-inner">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow flex items-center gap-2">
              <Target className="h-3 w-3 text-cyan/80" /> Weekly Targets
            </p>
            <p className="mt-1 text-[11px] text-mist">
              {formatDateKeyShort(start)} – {formatDateKeyShort(end)} · resets Monday
            </p>
          </div>
          <Link
            to="/settings"
            className="focus-ring inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-mist transition hover:text-cyan"
          >
            {entries.length > 0 ? "Edit" : "Set targets"}
            <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {entries.length === 0 ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] bg-white/[0.015] px-4 py-7 text-center">
            <Target className="h-6 w-6 text-mist/35" />
            <p className="mt-2 text-[12px] font-medium text-ice">No weekly targets set</p>
            <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-mist/60">
              Set your own weekly goals for pushups, pullups, gym days, running or walking. Progress
              is yours alone — there is no leaderboard.
            </p>
            <Link
              to="/settings"
              className="focus-ring mt-3 inline-flex items-center gap-1.5 rounded-lg border border-cyan/25 bg-cyan/10 px-3.5 py-2 text-[11px] font-semibold text-cyan transition hover:bg-cyan/15"
            >
              Configure targets <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {entries.map((entry) => {
              const isDistance = entry.key === "run" || entry.key === "walk";
              return (
                <div
                  key={entry.key}
                  className="flex flex-col items-center rounded-xl border border-white/[0.05] bg-white/[0.02] px-2 py-3 text-center"
                >
                  <ProgressRing value={entry.percent} size={82} strokeWidth={5} color={entry.color}>
                    <div className="leading-none">
                      <p
                        className="font-display text-[15px] font-semibold"
                        style={{ color: entry.color }}
                      >
                        {formatValue(entry.value, isDistance)}
                      </p>
                      <p className="mt-1 text-[7.5px] uppercase tracking-[0.12em] text-mist/50">
                        / {formatValue(entry.target, isDistance)}
                      </p>
                    </div>
                  </ProgressRing>
                  <p className="mt-2 text-[10.5px] font-semibold text-ice">{entry.label}</p>
                  <p className="mt-0.5 text-[8px] uppercase tracking-[0.1em] text-mist/50">
                    {entry.met
                      ? "Complete"
                      : `${formatValue(entry.remaining, isDistance)} ${entry.unitShort} left`}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
