import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  Dumbbell,
  Eye,
  Filter,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { formatDistanceKm, formatPace, isDistanceActivity } from "@/domain/stride";
import type { ActivityType, Workout } from "@/domain/types";
import { sortWorkoutsNewest } from "@/domain/stats";
import {
  formatDateKey,
  formatDateTime,
  formatWeekday,
  formatDayNumber,
  formatMonthShort,
} from "@/lib/dates";
import { formatNumber } from "@/lib/utils";
import { ACTIVITY_META, ACTIVITY_ORDER, workoutAmount } from "@/components/workout/activity";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { WorkoutFormModal } from "@/components/workout/WorkoutFormModal";

type CategoryFilter = "all" | ActivityType;

export function WorkoutsPage() {
  const { snapshot, deleteWorkout, busy } = useHunter();
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [visible, setVisible] = useState(15);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Workout | null>(null);
  const [viewing, setViewing] = useState<Workout | null>(null);
  const [deleting, setDeleting] = useState<Workout | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (!snapshot) return [];
    const query = search.trim().toLowerCase();
    return sortWorkoutsNewest(snapshot.workouts).filter((workout) => {
      if (category !== "all" && workout.activityType !== category) return false;
      if (from && workout.workoutDate < from) return false;
      if (to && workout.workoutDate > to) return false;
      if (query) {
        const haystack = `${workout.exerciseName} ${workout.notes}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [snapshot, category, search, from, to]);

  const summary = useMemo(() => {
    const pushups = filtered
      .filter((w) => w.activityType === "pushups")
      .reduce((sum, w) => sum + w.repetitions, 0);
    const pullups = filtered
      .filter((w) => w.activityType === "pullups")
      .reduce((sum, w) => sum + w.repetitions, 0);
    const gymDays = new Set(filtered.filter((w) => w.activityType === "gym").map((w) => w.workoutDate)).size;
    const activeDays = new Set(filtered.map((w) => w.workoutDate)).size;
    const distanceEntries = filtered.filter((w) => isDistanceActivity(w.activityType));
    const distanceKm =
      Math.round(
        distanceEntries.reduce((sum, w) => sum + Math.max(0, w.distanceKm ?? 0), 0) * 100,
      ) / 100;
    const steps = distanceEntries.reduce((sum, w) => sum + Math.max(0, w.steps ?? 0), 0);
    return { pushups, pullups, gymDays, activeDays, distanceKm, steps };
  }, [filtered]);

  useEffect(() => {
    setVisible(15);
  }, [category, search, from, to]);

  if (!snapshot) return null;

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (workout: Workout) => {
    setViewing(null);
    setDeleting(null);
    setEditing(workout);
    setFormOpen(true);
  };
  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteError(null);
    try {
      await deleteWorkout(deleting.id);
      setDeleting(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "The record could not be deleted.");
    }
  };

  const hasFilters = category !== "all" || search || from || to;

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        eyebrow="Training Archive"
        title="Workout Log"
        description="Every rep and every kilometre is evidence. Record pushups, pullups, gym days, runs and walks. The System recalculates streaks and achievements after every change."
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add Workout
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <FilterSummary label="Filtered pushups" value={formatNumber(summary.pushups)} color="#38BDF8" />
        <FilterSummary label="Filtered pullups" value={formatNumber(summary.pullups)} color="#A78BFA" />
        <FilterSummary label="Gym days" value={formatNumber(summary.gymDays)} color="#22C55E" />
        <FilterSummary label="Distance" value={formatDistanceKm(summary.distanceKm)} color="#F97316" />
        <FilterSummary label="Steps" value={formatNumber(summary.steps)} color="#14B8A6" />
        <FilterSummary label="Active days" value={formatNumber(summary.activeDays)} color="#38BDF8" />
      </div>

      <div className="panel p-4 sm:p-5">
        <div className="panel-inner">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 hidden items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-mist/50 sm:flex">
                <Filter className="h-3 w-3" /> Filter
              </span>
              <FilterPill active={category === "all"} onClick={() => setCategory("all")}>
                All records
              </FilterPill>
              {ACTIVITY_ORDER.map((type) => (
                <FilterPill
                  key={type}
                  active={category === type}
                  onClick={() => setCategory(type)}
                  color={ACTIVITY_META[type].color}
                >
                  {ACTIVITY_META[type].label}
                </FilterPill>
              ))}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mist/40" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search exercise or notes"
                  className="h-9 py-0 pl-9 text-xs"
                  aria-label="Search workouts"
                />
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  className="h-9 w-full py-0 text-xs sm:w-[138px]"
                  aria-label="Filter from date"
                  max={to || undefined}
                />
                <span className="text-[10px] text-mist/40">to</span>
                <Input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  className="h-9 w-full py-0 text-xs sm:w-[138px]"
                  aria-label="Filter to date"
                  min={from || undefined}
                />
              </div>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setCategory("all");
                    setSearch("");
                    setFrom("");
                    setTo("");
                  }}
                  className="focus-ring inline-flex items-center justify-center gap-1 rounded-md border border-white/10 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.1em] text-mist transition hover:text-ice"
                >
                  <X className="h-3 w-3" /> Clear
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-4 hud-divider" />

          {snapshot.workouts.length === 0 ? (
            <EmptyState
              icon={Dumbbell}
              title="The training archive is empty"
              description="Record your first workout to awaken the System, establish a baseline and begin rank assessment."
              action={
                <Button onClick={openAdd}>
                  <Plus className="h-4 w-4" /> Log First Workout
                </Button>
              }
              className="mt-4"
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No records match"
              description="Adjust your category, search text or date range to find the record you need."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setCategory("all");
                    setSearch("");
                    setFrom("");
                    setTo("");
                  }}
                >
                  Reset filters
                </Button>
              }
              className="mt-4"
            />
          ) : (
            <>
              <div className="mt-4 space-y-2">
                {filtered.slice(0, visible).map((workout) => {
                  const meta = ACTIVITY_META[workout.activityType];
                  return (
                    <div
                      key={workout.id}
                      className="group relative flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-white/[0.018] p-3.5 transition hover:border-white/12 hover:bg-white/[0.03] sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="w-11 shrink-0 rounded-lg border border-white/[0.07] bg-black/25 py-1.5 text-center">
                          <p className="text-[8px] uppercase tracking-[0.06em] text-mist/50">
                            {formatMonthShort(workout.workoutDate)}
                          </p>
                          <p className="font-display text-base font-semibold leading-tight text-ice">
                            {formatDayNumber(workout.workoutDate)}
                          </p>
                          <p className="text-[7px] uppercase tracking-[0.12em] text-mist/35">
                            {formatWeekday(workout.workoutDate)}
                          </p>
                        </div>
                        <span
                          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border"
                          style={{
                            borderColor: `${meta.color}2b`,
                            background: `${meta.color}0d`,
                            color: meta.color,
                          }}
                        >
                          <meta.icon className="h-4 w-4" strokeWidth={1.8} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-[13px] font-semibold text-ice">
                              {workout.exerciseName}
                            </p>
                            <span
                              className="rounded-full border px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.1em]"
                              style={{
                                borderColor: `${meta.color}30`,
                                color: meta.color,
                                background: `${meta.color}0b`,
                              }}
                            >
                              {meta.short}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[10.5px] text-mist/60">
                            {workout.notes || `${formatDateKey(workout.workoutDate)} · manual entry`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pl-[54px] sm:pl-0">
                        <div className="text-right sm:w-28">
                          {(() => {
                            const amount = workoutAmount(workout);
                            return (
                              <>
                                <p className="font-display text-[13px] font-semibold" style={{ color: meta.color }}>
                                  {amount.value}
                                </p>
                                <p className="text-[8px] uppercase tracking-[0.12em] text-mist/40">
                                  {amount.unit}
                                </p>
                              </>
                            );
                          })()}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewing(workout)}
                            aria-label={`View ${workout.exerciseName} details`}
                            className="focus-ring grid h-8 w-8 place-items-center rounded-md border border-transparent text-mist/60 transition hover:border-white/10 hover:bg-white/5 hover:text-ice"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(workout)}
                            aria-label={`Edit ${workout.exerciseName}`}
                            className="focus-ring grid h-8 w-8 place-items-center rounded-md border border-transparent text-mist/60 transition hover:border-cyan/20 hover:bg-cyan/[0.06] hover:text-cyan"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleting(workout);
                            }}
                            aria-label={`Delete ${workout.exerciseName}`}
                            className="focus-ring grid h-8 w-8 place-items-center rounded-md border border-transparent text-mist/60 transition hover:border-red-400/20 hover:bg-red-500/[0.08] hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
                <p className="text-[10px] uppercase tracking-[0.12em] text-mist/45">
                  Showing {Math.min(visible, filtered.length)} of {filtered.length} records
                </p>
                {visible < filtered.length ? (
                  <Button variant="secondary" size="sm" onClick={() => setVisible((value) => value + 15)}>
                    <ChevronDown className="h-3.5 w-3.5" /> Load more records
                  </Button>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-3 text-[10.5px] leading-relaxed text-mist/55">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-cyan/55" />
        FITBRINE is a manually logged, trust-based fitness system. The System cannot verify that an
        exercise was physically performed. Corrections and deletions immediately recalculate all
        derived statistics, rank and achievement eligibility.
      </div>

      <WorkoutFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initial={editing}
      />

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        eyebrow="TRAINING RECORD"
        title={viewing?.exerciseName ?? "Workout Detail"}
        subtitle={viewing ? `${ACTIVITY_META[viewing.activityType].label} · ${formatDateKey(viewing.workoutDate)}` : undefined}
        accent={viewing ? ACTIVITY_META[viewing.activityType].color : "#38BDF8"}
        size="md"
        footer={
          viewing ? (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              <Button
                variant="danger"
                onClick={() => {
                  setDeleteError(null);
                  setDeleting(viewing);
                  setViewing(null);
                }}
              >
                <Trash2 className="h-4 w-4" /> Delete record
              </Button>
              <Button variant="secondary" onClick={() => openEdit(viewing)}>
                <Pencil className="h-4 w-4" /> Edit record
              </Button>
            </div>
          ) : null
        }
      >
        {viewing ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <DetailCell label="Category" value={ACTIVITY_META[viewing.activityType].label} />
              {isDistanceActivity(viewing.activityType) ? (
                <>
                  <DetailCell label="Distance" value={formatDistanceKm(viewing.distanceKm)} />
                  <DetailCell label="Steps" value={formatNumber(viewing.steps)} />
                  <DetailCell
                    label="Duration"
                    value={viewing.durationMinutes > 0 ? `${viewing.durationMinutes} min` : "Not recorded"}
                  />
                  <DetailCell
                    label="Pace"
                    value={formatPace(viewing.distanceKm, viewing.durationMinutes) ?? "—"}
                  />
                </>
              ) : (
                <DetailCell
                  label={viewing.activityType === "gym" ? "Contribution" : "Repetitions"}
                  value={
                    viewing.activityType === "gym"
                      ? "1 gym day"
                      : `${formatNumber(viewing.repetitions)} reps`
                  }
                />
              )}
              <DetailCell label="Workout date" value={formatDateKey(viewing.workoutDate)} />
              <DetailCell label="Recorded" value={formatDateTime(viewing.createdAt)} />
            </div>
            <div>
              <p className="muted-label">Notes</p>
              <p className="mt-1.5 whitespace-pre-wrap break-words rounded-lg border border-white/[0.06] bg-black/20 px-3.5 py-3 text-xs leading-relaxed text-mist">
                {viewing.notes || "No notes recorded for this session."}
              </p>
            </div>
            <div className="flex items-center gap-2 text-[9.5px] uppercase tracking-[0.1em] text-mist/35">
              <CalendarDays className="h-3 w-3" /> Last updated {formatDateTime(viewing.updatedAt)}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        eyebrow="CONFIRM DELETION"
        title="Remove training record?"
        subtitle="This action recalculates all lifetime totals, streaks, rank and achievement eligibility."
        accent="#F87171"
        size="sm"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setDeleting(null)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete} loading={busy}>
              <Trash2 className="h-4 w-4" /> Remove record
            </Button>
          </div>
        }
      >
        {deleting ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-red-400/20 bg-red-500/[0.06] p-3 text-[12px] text-mist">
              <p className="font-medium text-ice">{deleting.exerciseName}</p>
              <p className="mt-1 text-[11px]">
                {formatDateKey(deleting.workoutDate)}
                {isDistanceActivity(deleting.activityType)
                  ? ` · ${formatDistanceKm(deleting.distanceKm)} · ${formatNumber(deleting.steps)} steps`
                  : deleting.activityType !== "gym"
                    ? ` · ${formatNumber(deleting.repetitions)} reps`
                    : " · gym day"}
              </p>
            </div>
            <p className="text-[11px] leading-relaxed text-mist/65">
              Unlocked achievements remain permanently in your archive. Rank may be revised if the
              removal changes your qualifying totals.
            </p>
            {deleteError ? <p className="text-[11px] text-red-300">{deleteError}</p> : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function FilterPill({
  active,
  onClick,
  children,
  color = "#38BDF8",
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  color?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="focus-ring rounded-full border px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.1em] transition"
      style={{
        borderColor: active ? `${color}55` : "rgba(148,163,184,0.1)",
        background: active ? `${color}12` : "transparent",
        color: active ? color : "#8491A5",
      }}
    >
      {children}
    </button>
  );
}

function FilterSummary({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="panel px-3.5 py-3">
      <div className="panel-inner">
        <p className="muted-label">{label}</p>
        <p className="mt-1.5 font-display text-lg font-semibold" style={{ color }}>
          {value}
        </p>
      </div>
    </div>
  );
}

function DetailCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
      <p className="text-[8px] uppercase tracking-[0.14em] text-mist/45">{label}</p>
      <p className="mt-1 text-[11.5px] font-medium text-ice">{value}</p>
    </div>
  );
}
