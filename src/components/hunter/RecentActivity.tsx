import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, Dumbbell } from "lucide-react";
import type { Workout } from "@/domain/types";
import { formatDateKeyShort, relativeTime } from "@/lib/dates";
import { ACTIVITY_META, workoutAmount } from "@/components/workout/activity";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

interface RecentActivityProps {
  workouts: Workout[];
  className?: string;
}

export function RecentActivity({ workouts, className }: RecentActivityProps) {
  const navigate = useNavigate();
  return (
    <div className={`panel p-4 sm:p-5 ${className ?? ""}`}>
      <div className="panel-inner flex h-full flex-col">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Recent Activity</p>
            <p className="mt-1 text-[11px] text-mist">Latest Hunter transmissions</p>
          </div>
          <Link
            to="/workouts"
            className="focus-ring inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-mist transition hover:text-cyan"
          >
            Full log <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="mt-4 flex-1">
          {workouts.length === 0 ? (
            <EmptyState
              compact
              icon={Dumbbell}
              title="No records yet"
              description="Your first logged workout will appear here and begin your Hunter record."
              action={
                <Button size="sm" variant="outline" onClick={() => navigate("/workouts")}>
                  Log first workout
                </Button>
              }
            />
          ) : (
            <div className="space-y-1">
              {workouts.slice(0, 4).map((workout) => {
                const meta = ACTIVITY_META[workout.activityType];
                return (
                  <div
                    key={workout.id}
                    className="flex items-center gap-3 rounded-lg px-1.5 py-2 transition hover:bg-white/[0.025]"
                  >
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border"
                      style={{
                        borderColor: `${meta.color}2b`,
                        background: `${meta.color}0d`,
                        color: meta.color,
                      }}
                    >
                      <meta.icon className="h-4 w-4" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11.5px] font-medium text-ice">
                        {workout.exerciseName}
                      </p>
                      <p className="mt-0.5 text-[9.5px] uppercase tracking-[0.08em] text-mist/50">
                        {formatDateKeyShort(workout.workoutDate)}
                        <span className="mx-1.5 text-mist/25">·</span>
                        {relativeTime(workout.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      {(() => {
                        const amount = workoutAmount(workout);
                        return (
                          <>
                            <p className="font-display text-[11px] font-semibold" style={{ color: meta.color }}>
                              {amount.value}
                            </p>
                            <p className="text-[8px] uppercase tracking-[0.12em] text-mist/40">
                              {amount.unit}
                            </p>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
