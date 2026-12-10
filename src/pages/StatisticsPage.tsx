import { useMemo, useState } from "react";
import {
  Activity,
  Calendar,
  CalendarCheck,
  CalendarDays,
  Flame,
  Footprints,
  Gauge,
  Route,
  Trophy,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useHunter } from "@/context/HunterContext";
import {
  buildDailySeries,
  buildHeatmap,
  buildMonthlySeries,
  type DailyPoint,
} from "@/domain/stats";
import {
  buildEnduranceSummary,
  buildPaceSeries,
  buildWeeklyDistanceSeries,
  formatPaceSeconds,
  type EnduranceSummary,
  type PacePoint,
  type WeeklyDistancePoint,
} from "@/domain/endurance";
import { formatDateKey, monthLabel, todayKey } from "@/lib/dates";
import { formatDistanceKm } from "@/domain/stride";
import { cn, formatCompact, formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { ForecastPanel } from "@/components/hunter/ForecastPanel";
import { BarChart3 } from "lucide-react";

const RANGES = [
  { days: 7, label: "7D", description: "Last 7 days" },
  { days: 30, label: "30D", description: "Last 30 days" },
  { days: 90, label: "90D", description: "Last 90 days" },
  { days: 365, label: "1Y", description: "Last 365 days" },
] as const;

const HEATMAP_COLORS = [
  "rgba(148,163,184,0.055)",
  "rgba(56,189,248,0.16)",
  "rgba(56,189,248,0.34)",
  "rgba(56,189,248,0.58)",
  "#38BDF8",
] as const;

export function StatisticsPage() {
  const { snapshot } = useHunter();
  const [range, setRange] = useState<number>(30);

  const daily = useMemo(
    () => (snapshot ? buildDailySeries(snapshot.workouts, range) : []),
    [snapshot, range],
  );
  const monthly = useMemo(
    () => (snapshot ? buildMonthlySeries(snapshot.workouts, 6) : []),
    [snapshot],
  );

  const endurance = useMemo(
    () => buildEnduranceSummary(snapshot?.workouts ?? []),
    [snapshot],
  );
  const weeklyDistance = useMemo(
    () => buildWeeklyDistanceSeries(snapshot?.workouts ?? [], 12),
    [snapshot],
  );
  const runPace = useMemo(
    () => buildPaceSeries(snapshot?.workouts ?? [], "run", 40),
    [snapshot],
  );
  const walkPace = useMemo(
    () => buildPaceSeries(snapshot?.workouts ?? [], "walk", 40),
    [snapshot],
  );

  const rangeSummary = useMemo(() => {
    const pushups = daily.reduce((sum, point) => sum + point.pushups, 0);
    const pullups = daily.reduce((sum, point) => sum + point.pullups, 0);
    const activeDays = daily.filter((point) => point.active > 0).length;
    const gymDays = daily.filter((point) => point.gym > 0).length;
    const workouts = daily.reduce((sum, point) => sum + point.workouts, 0);
    const distanceKm =
      Math.round(daily.reduce((sum, point) => sum + point.distanceKm, 0) * 100) / 100;
    const steps = daily.reduce((sum, point) => sum + point.steps, 0);
    const runDistanceKm =
      Math.round(daily.reduce((sum, point) => sum + point.runDistanceKm, 0) * 100) / 100;
    const walkDistanceKm =
      Math.round(daily.reduce((sum, point) => sum + point.walkDistanceKm, 0) * 100) / 100;
    return {
      pushups,
      pullups,
      activeDays,
      gymDays,
      workouts,
      distanceKm,
      steps,
      runDistanceKm,
      walkDistanceKm,
      consistency: range === 0 ? 0 : (activeDays / range) * 100,
    };
  }, [daily, range]);

  const records = useMemo(() => {
    if (!snapshot) {
      return {
        bestPushups: { date: "", value: 0 },
        bestPullups: { date: "", value: 0 },
        bestRun: { date: "", value: 0 },
        bestWalk: { date: "", value: 0 },
        bestMonth: { label: "—", value: 0 },
        bestGymMonth: { label: "—", value: 0 },
        lifetimeVolume: 0,
        averageActiveDay: 0,
      };
    }
    const pushByDate = new Map<string, number>();
    const pullByDate = new Map<string, number>();
    const runByDate = new Map<string, number>();
    const walkByDate = new Map<string, number>();
    for (const workout of snapshot.workouts) {
      if (workout.activityType === "pushups") {
        pushByDate.set(
          workout.workoutDate,
          (pushByDate.get(workout.workoutDate) ?? 0) + workout.repetitions,
        );
      }
      if (workout.activityType === "pullups") {
        pullByDate.set(
          workout.workoutDate,
          (pullByDate.get(workout.workoutDate) ?? 0) + workout.repetitions,
        );
      }
      if (workout.activityType === "run") {
        runByDate.set(
          workout.workoutDate,
          (runByDate.get(workout.workoutDate) ?? 0) + Math.max(0, workout.distanceKm ?? 0),
        );
      }
      if (workout.activityType === "walk") {
        walkByDate.set(
          workout.workoutDate,
          (walkByDate.get(workout.workoutDate) ?? 0) + Math.max(0, workout.distanceKm ?? 0),
        );
      }
    }
    const best = (map: Map<string, number>) => {
      let date = "";
      let value = 0;
      for (const [key, count] of map) {
        if (count > value) {
          value = count;
          date = key;
        }
      }
      return { date, value };
    };
    const bestMonth = monthly.reduce(
      (best, point) => (point.activeDays > best.value ? { label: point.label, value: point.activeDays } : best),
      { label: "—", value: 0 },
    );
    const bestGymMonth = monthly.reduce(
      (best, point) => (point.gymDays > best.value ? { label: point.label, value: point.gymDays } : best),
      { label: "—", value: 0 },
    );
    const lifetimeVolume = snapshot.stats.totalPushups + snapshot.stats.totalPullups;
    const averageActiveDay =
      snapshot.stats.totalActiveDays > 0
        ? Math.round(lifetimeVolume / snapshot.stats.totalActiveDays)
        : 0;

    return {
      bestPushups: best(pushByDate),
      bestPullups: best(pullByDate),
      bestRun: best(runByDate),
      bestWalk: best(walkByDate),
      bestMonth,
      bestGymMonth,
      lifetimeVolume,
      averageActiveDay,
    };
  }, [snapshot, monthly]);

  if (!snapshot) return null;

  const hasAnyData = snapshot.workouts.length > 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        eyebrow="Combat Analytics"
        title="Statistics"
        description="Lifetime output, streaks, consistency and on-device forecasts. Every figure is derived from your manual training records and recalculates the instant a record is added, edited or removed."
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Current Streak"
          value={snapshot.stats.currentStreak}
          suffix="days"
          icon={Flame}
          accent="#F97316"
          emphasis
          footer={`Best: ${snapshot.stats.longestStreak} days`}
        />
        <StatCard
          label="Longest Streak"
          value={snapshot.stats.longestStreak}
          suffix="days"
          icon={Trophy}
          accent="#EAB308"
          footer="Recorded personal best"
        />
        <StatCard
          label="Active Days"
          value={snapshot.stats.totalActiveDays}
          icon={CalendarDays}
          accent="#38BDF8"
          footer={`${snapshot.stats.totalWorkouts} total workouts`}
        />
        <StatCard
          label="Avg / Active Day"
          value={formatNumber(records.averageActiveDay)}
          icon={Gauge}
          accent="#A78BFA"
          footer="Reps across all active days"
        />
        <StatCard
          label="Distance"
          value={formatDistanceKm(snapshot.stats.totalDistanceKm)}
          icon={Route}
          accent="#F97316"
          footer={`${formatNumber(snapshot.stats.totalSteps)} steps`}
        />
        <StatCard
          label="Best Month"
          value={snapshot.stats.monthlyMaxActiveDays}
          suffix="days"
          icon={CalendarCheck}
          accent="#22C55E"
          footer="Most active days in one month"
        />
      </div>

      <ForecastPanel
        workouts={snapshot.workouts}
        stats={snapshot.stats}
        targets={snapshot.settings.weeklyTargets}
      />

      <div className="panel p-4 sm:p-5">
        <div className="panel-inner">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="eyebrow">Training Volume</p>
              <p className="mt-1 text-[11px] text-mist">
                Pushups and pullups logged over the selected window
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-white/[0.07] bg-black/20 p-1">
              {RANGES.map((entry) => (
                <button
                  key={entry.days}
                  type="button"
                  onClick={() => setRange(entry.days)}
                  aria-pressed={range === entry.days}
                  className={cn(
                    "focus-ring rounded-md px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] transition",
                    range === entry.days
                      ? "bg-cyan/15 text-cyan shadow-[inset_0_0_0_1px_rgba(56,189,248,0.25)]"
                      : "text-mist/60 hover:text-ice",
                  )}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <RangeStat label="Pushups" value={formatNumber(rangeSummary.pushups)} color="#38BDF8" />
            <RangeStat label="Pullups" value={formatNumber(rangeSummary.pullups)} color="#A78BFA" />
            <RangeStat label="Distance" value={formatDistanceKm(rangeSummary.distanceKm)} color="#F97316" />
            <RangeStat label="Steps" value={formatNumber(rangeSummary.steps)} color="#14B8A6" />
            <RangeStat label="Active days" value={formatNumber(rangeSummary.activeDays)} color="#22C55E" />
            <RangeStat label="Workouts" value={formatNumber(rangeSummary.workouts)} color="#EAB308" />
          </div>

          {hasAnyData ? (
            <div className="mt-4">
              <DailyChart data={daily} range={range} />
            </div>
          ) : (
            <EmptyState
              icon={BarChart3}
              title="No analytics yet"
              description="Log your first workout to begin building the progression curve. Charts populate automatically."
              compact
              className="mt-4"
            />
          )}
        </div>
      </div>

      <div className="panel p-4 sm:p-5">
        <div className="panel-inner">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="eyebrow">Endurance Output</p>
              <p className="mt-1 text-[11px] text-mist">
                Running and walking distance across the selected window
              </p>
            </div>
            <span className="hud-chip flex items-center gap-1">
              <Route className="h-3 w-3 text-orange-400/80" />
              {formatDistanceKm(rangeSummary.distanceKm)}
            </span>
          </div>

          {rangeSummary.distanceKm > 0 ? (
            <div className="mt-4">
              <EnduranceChart data={daily} range={range} />
            </div>
          ) : (
            <div className="mt-4 grid place-items-center rounded-lg border border-dashed border-white/[0.08] bg-white/[0.015] px-4 py-8 text-center">
              <Footprints className="h-6 w-6 text-mist/35" />
              <p className="mt-2 text-[12px] font-medium text-ice">No distance logged in this window</p>
              <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-mist/60">
                Log a run or walk with your step count and the System will chart the kilometres here.
              </p>
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <RangeStat label="Run distance" value={formatDistanceKm(rangeSummary.runDistanceKm)} color="#F97316" />
            <RangeStat label="Walk distance" value={formatDistanceKm(rangeSummary.walkDistanceKm)} color="#14B8A6" />
            <RangeStat label="Run days" value={formatNumber(snapshot.stats.totalRunDays)} color="#F97316" />
            <RangeStat label="Walk days" value={formatNumber(snapshot.stats.totalWalkDays)} color="#14B8A6" />
          </div>
        </div>
      </div>

      <EnduranceDepthPanel
        summary={endurance}
        weeklyDistance={weeklyDistance}
        runPace={runPace}
        walkPace={walkPace}
      />

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <HeatmapPanel workouts={snapshot.workouts} />
        <ConsistencyPanel
          rangeLabel={RANGES.find((entry) => entry.days === range)?.description ?? "Selected range"}
          consistency={rangeSummary.consistency}
          activeDays={rangeSummary.activeDays}
          range={range}
          currentStreak={snapshot.stats.currentStreak}
          longestStreak={snapshot.stats.longestStreak}
          monthlyMax={snapshot.stats.monthlyMaxActiveDays}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <MonthlyPanel monthly={monthly} />
        <RecordsPanel
          bestPushups={records.bestPushups}
          bestPullups={records.bestPullups}
          bestRun={records.bestRun}
          bestWalk={records.bestWalk}
          bestMonth={records.bestMonth}
          bestGymMonth={records.bestGymMonth}
          lifetimeVolume={records.lifetimeVolume}
          totalPushups={snapshot.stats.totalPushups}
          totalPullups={snapshot.stats.totalPullups}
          totalGymDays={snapshot.stats.totalGymDays}
          totalDistanceKm={snapshot.stats.totalDistanceKm}
          totalSteps={snapshot.stats.totalSteps}
          totalRunDays={snapshot.stats.totalRunDays}
          totalWalkDays={snapshot.stats.totalWalkDays}
        />
      </div>

      <div className="rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-3 text-[10px] leading-relaxed text-mist/50">
        Analytics are computed locally from the same authoritative workout set used for rank and
        achievements. Streaks count consecutive calendar dates with at least one qualifying record.
        A day without a record breaks the chain; there is no manual streak adjustment. Unique gym
        days gate rank, and each gym session awards 30 XP toward account level. Running and walking
        are converted from steps using your profile height, earn XP and protect your streak, but do
        not affect Hunter Rank.
      </div>
    </div>
  );
}

function DailyChart({ data, range }: { data: DailyPoint[]; range: number }) {
  const interval = range <= 7 ? 0 : range <= 30 ? 4 : range <= 90 ? 12 : 45;
  return (
    <div className="w-full">
      <div className="relative h-[236px] w-full sm:h-[262px]">
        <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="stats-push" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.38} />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="stats-pull" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A78BFA" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#A78BFA" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.08)" vertical={false} />
          <XAxis
            dataKey="label"
            interval={interval}
            axisLine={false}
            tickLine={false}
            padding={{ left: 0, right: 14 }}
            tick={{ fill: "#8491A5", fontSize: 9.5, fontFamily: "Inter Variable" }}
            dy={8}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#8491A5", fontSize: 9.5, fontFamily: "Inter Variable" }}
            tickFormatter={(value: number) => formatCompact(value)}
            width={54}
          />
          <Tooltip
            cursor={{ stroke: "rgba(56,189,248,0.25)", strokeDasharray: "3 3" }}
            content={({ active, payload, label }) => {
              if (!active || !payload || payload.length === 0) return null;
              return (
                <div className="rounded-lg border border-cyan/20 bg-[#090E18]/95 px-3 py-2 shadow-2xl backdrop-blur-xl">
                  <p className="font-display text-[9px] uppercase tracking-[0.16em] text-mist">
                    {label}
                  </p>
                  <div className="mt-1.5 space-y-1">
                    {payload.map((entry) => (
                      <p key={String(entry.dataKey)} className="flex items-center gap-2 text-[11px]">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ background: entry.color ?? "#38BDF8" }}
                        />
                        <span className="text-mist">{entry.name}</span>
                        <span className="ml-auto font-display font-semibold text-ice">
                          {formatNumber(Number(entry.value ?? 0))}
                        </span>
                      </p>
                    ))}
                  </div>
                </div>
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="pushups"
            name="Pushups"
            stroke="#38BDF8"
            strokeWidth={2}
            fill="url(#stats-push)"
            isAnimationActive={false}
            activeDot={{ r: 3.5, fill: "#38BDF8", stroke: "#080B12", strokeWidth: 2 }}
          />
          <Area
            type="monotone"
            dataKey="pullups"
            name="Pullups"
            stroke="#A78BFA"
            strokeWidth={1.8}
            fill="url(#stats-pull)"
            isAnimationActive={false}
            activeDot={{ r: 3.5, fill: "#A78BFA", stroke: "#080B12", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
      </div>
      <div className="mt-1 flex items-center gap-4 pl-10 text-[9px] uppercase tracking-[0.12em] text-mist/55">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full bg-cyan" /> Pushups
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full bg-[#A78BFA]" /> Pullups
        </span>
      </div>
    </div>
  );
}

function EnduranceChart({ data, range }: { data: DailyPoint[]; range: number }) {
  const interval = range <= 7 ? 0 : range <= 30 ? 4 : range <= 90 ? 12 : 45;
  return (
    <div className="w-full">
      <div className="relative h-[200px] w-full sm:h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 6, left: -18, bottom: 0 }} barCategoryGap="20%">
            <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.08)" vertical={false} />
            <XAxis
              dataKey="label"
              interval={interval}
              axisLine={false}
              tickLine={false}
              padding={{ left: 0, right: 14 }}
              tick={{ fill: "#8491A5", fontSize: 9.5, fontFamily: "Inter Variable" }}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#8491A5", fontSize: 9.5, fontFamily: "Inter Variable" }}
              tickFormatter={(value: number) => `${formatCompact(value)}`}
              width={54}
            />
            <Tooltip
              cursor={{ fill: "rgba(56,189,248,0.06)" }}
              content={({ active, payload, label }) => {
                if (!active || !payload || payload.length === 0) return null;
                const total = payload.reduce((sum, entry) => sum + Number(entry.value ?? 0), 0);
                return (
                  <div className="rounded-lg border border-orange-400/20 bg-[#090E18]/95 px-3 py-2 shadow-2xl backdrop-blur-xl">
                    <p className="font-display text-[9px] uppercase tracking-[0.16em] text-mist">
                      {label}
                    </p>
                    <div className="mt-1.5 space-y-1">
                      {payload.map((entry) => (
                        <p key={String(entry.dataKey)} className="flex items-center gap-2 text-[11px]">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ background: entry.color ?? "#F97316" }}
                          />
                          <span className="text-mist">{entry.name}</span>
                          <span className="ml-auto font-display font-semibold text-ice">
                            {formatDistanceKm(Number(entry.value ?? 0))}
                          </span>
                        </p>
                      ))}
                      <p className="flex items-center justify-between border-t border-white/10 pt-1 text-[10px] text-mist/60">
                        <span>Total</span>
                        <span className="font-display font-semibold text-ice">
                          {formatDistanceKm(total)}
                        </span>
                      </p>
                    </div>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="runDistanceKm"
              name="Running"
              stackId="distance"
              fill="#F97316"
              radius={[0, 0, 0, 0]}
              isAnimationActive={false}
            />
            <Bar
              dataKey="walkDistanceKm"
              name="Walking"
              stackId="distance"
              fill="#14B8A6"
              radius={[2, 2, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 flex items-center gap-4 pl-10 text-[9px] uppercase tracking-[0.12em] text-mist/55">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full bg-[#F97316]" /> Running
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full bg-[#14B8A6]" /> Walking
        </span>
        <span className="ml-auto normal-case tracking-normal text-mist/40">kilometres / day</span>
      </div>
    </div>
  );
}

function EnduranceDepthPanel({
  summary,
  weeklyDistance,
  runPace,
  walkPace,
}: {
  summary: EnduranceSummary;
  weeklyDistance: WeeklyDistancePoint[];
  runPace: PacePoint[];
  walkPace: PacePoint[];
}) {
  const sessions = summary.runSessions + summary.walkSessions;
  return (
    <div className="panel p-4 sm:p-5">
      <div className="panel-inner">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="eyebrow">Endurance Depth</p>
            <p className="mt-1 text-[11px] text-mist">
              Pace trends, weekly distance and personal bests from your timed runs and walks.
            </p>
          </div>
          <span className="hud-chip flex items-center gap-1">
            <Route className="h-3 w-3 text-orange-400/80" />
            {formatNumber(sessions)} sessions
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <EnduranceStat
            label="Longest run"
            value={summary.longestRun ? formatDistanceKm(summary.longestRun.distanceKm) : "—"}
            hint={
              summary.longestRun
                ? formatDateKey(summary.longestRun.date)
                : "No runs recorded yet"
            }
            color="#F97316"
          />
          <EnduranceStat
            label="Longest walk"
            value={summary.longestWalk ? formatDistanceKm(summary.longestWalk.distanceKm) : "—"}
            hint={
              summary.longestWalk
                ? formatDateKey(summary.longestWalk.date)
                : "No walks recorded yet"
            }
            color="#14B8A6"
          />
          <EnduranceStat
            label="Best run pace"
            value={summary.bestRunPace?.pace ?? "—"}
            hint={
              summary.bestRunPace
                ? `${formatDistanceKm(summary.bestRunPace.distanceKm)} · ${formatDateKey(
                    summary.bestRunPace.date,
                  )}`
                : "Add a run duration to unlock pace"
            }
            color="#38BDF8"
          />
          <EnduranceStat
            label="Best 5K+ pace"
            value={summary.best5kPace?.pace ?? "—"}
            hint={
              summary.best5kPace
                ? `Average pace of a ${formatDistanceKm(summary.best5kPace.distanceKm)} run`
                : "Log a 5 km+ run with duration"
            }
            color="#EAB308"
          />
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <WeeklyDistanceChart data={weeklyDistance} />
          <PaceTrendChart runPace={runPace} walkPace={walkPace} />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MiniEnduranceMetric
            label="Avg run pace"
            value={
              summary.averageRunPaceSeconds !== null
                ? formatPaceSeconds(summary.averageRunPaceSeconds)
                : "—"
            }
          />
          <MiniEnduranceMetric
            label="Avg walk pace"
            value={
              summary.averageWalkPaceSeconds !== null
                ? formatPaceSeconds(summary.averageWalkPaceSeconds)
                : "—"
            }
          />
          <MiniEnduranceMetric
            label="Timed sessions"
            value={`${formatNumber(summary.timedSessions)} of ${formatNumber(sessions)}`}
          />
          <MiniEnduranceMetric
            label="Time moving"
            value={
              summary.totalDurationMinutes > 0
                ? `${formatNumber(Math.round(summary.totalDurationMinutes / 60))} h`
                : "—"
            }
          />
        </div>

        <p className="mt-3 text-[9px] leading-relaxed text-mist/40">
          No GPS splits are stored, so “best 5K+” is the fastest average pace of any run covering at
          least 5 km — not a measured 5 km split.
        </p>
      </div>
    </div>
  );
}

function EnduranceStat({
  label,
  value,
  hint,
  color,
}: {
  label: string;
  value: string;
  hint: string;
  color: string;
}) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
      <p className="text-[8px] uppercase tracking-[0.14em] text-mist/50">{label}</p>
      <p className="mt-1 font-display text-[14px] font-semibold" style={{ color }}>
        {value}
      </p>
      <p className="mt-0.5 truncate text-[9px] text-mist/45">{hint}</p>
    </div>
  );
}

function MiniEnduranceMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-black/15 px-2 py-2 text-center">
      <p className="font-display text-[11px] font-semibold text-ice">{value}</p>
      <p className="mt-0.5 text-[7.5px] uppercase tracking-[0.12em] text-mist/50">{label}</p>
    </div>
  );
}

function WeeklyDistanceChart({ data }: { data: WeeklyDistancePoint[] }) {
  const total = data.reduce((sum, point) => sum + point.distanceKm, 0);
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="eyebrow">Weekly Distance</p>
          <p className="mt-1 text-[10px] text-mist/60">Last 12 weeks · Monday-based</p>
        </div>
        <span className="hud-chip">{formatDistanceKm(total)}</span>
      </div>

      {total > 0 ? (
        <>
          <div className="mt-3 h-[196px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 6, right: 4, left: -20, bottom: 0 }} barCategoryGap="22%">
                <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={2}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#8491A5", fontSize: 9, fontFamily: "Inter Variable" }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#8491A5", fontSize: 9, fontFamily: "Inter Variable" }}
                  tickFormatter={(value: number) => formatCompact(value)}
                  width={46}
                />
                <Tooltip
                  cursor={{ fill: "rgba(56,189,248,0.05)" }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const totalWeek = payload.reduce((sum, entry) => sum + Number(entry.value ?? 0), 0);
                    return (
                      <div className="rounded-lg border border-orange-400/20 bg-[#090E18]/95 px-3 py-2 shadow-2xl backdrop-blur-xl">
                        <p className="font-display text-[9px] uppercase tracking-[0.16em] text-mist">
                          Week of {label}
                        </p>
                        <div className="mt-1.5 space-y-1">
                          {payload.map((entry) => (
                            <p key={String(entry.dataKey)} className="flex items-center gap-2 text-[11px]">
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ background: entry.color ?? "#F97316" }}
                              />
                              <span className="text-mist">{entry.name}</span>
                              <span className="ml-auto font-display font-semibold text-ice">
                                {formatDistanceKm(Number(entry.value ?? 0))}
                              </span>
                            </p>
                          ))}
                          <p className="flex items-center justify-between border-t border-white/10 pt-1 text-[10px] text-mist/60">
                            <span>Total</span>
                            <span className="font-display font-semibold text-ice">
                              {formatDistanceKm(totalWeek)}
                            </span>
                          </p>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="runDistanceKm" name="Running" stackId="week" fill="#F97316" isAnimationActive={false} />
                <Bar
                  dataKey="walkDistanceKm"
                  name="Walking"
                  stackId="week"
                  fill="#14B8A6"
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 flex items-center gap-4 pl-8 text-[9px] uppercase tracking-[0.12em] text-mist/55">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-3 rounded-full bg-[#F97316]" /> Running
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-3 rounded-full bg-[#14B8A6]" /> Walking
            </span>
          </div>
        </>
      ) : (
        <div className="mt-3 grid place-items-center rounded-lg border border-dashed border-white/[0.08] bg-white/[0.01] px-4 py-10 text-center">
          <Footprints className="h-5 w-5 text-mist/30" />
          <p className="mt-2 text-[11px] text-mist/60">No weekly distance yet.</p>
        </div>
      )}
    </div>
  );
}

function PaceTrendChart({ runPace, walkPace }: { runPace: PacePoint[]; walkPace: PacePoint[] }) {
  const [type, setType] = useState<"run" | "walk">("run");
  const data = type === "run" ? runPace : walkPace;
  const color = type === "run" ? "#F97316" : "#14B8A6";

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="eyebrow">Pace Trend</p>
          <p className="mt-1 text-[10px] text-mist/60">Lower is faster · timed sessions only</p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-white/[0.07] bg-black/20 p-0.5">
          {(["run", "walk"] as const).map((entry) => (
            <button
              key={entry}
              type="button"
              onClick={() => setType(entry)}
              aria-pressed={type === entry}
              className={cn(
                "focus-ring rounded-md px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] transition",
                type === entry ? "bg-white/10 text-ice" : "text-mist/55 hover:text-ice",
              )}
            >
              {entry}
            </button>
          ))}
        </div>
      </div>

      {data.length > 0 ? (
        <>
          <div className="mt-3 h-[196px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval="preserveStartEnd"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#8491A5", fontSize: 9, fontFamily: "Inter Variable" }}
                  dy={6}
                />
                <YAxis
                  reversed
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#8491A5", fontSize: 9, fontFamily: "Inter Variable" }}
                  tickFormatter={(value: number) => formatPaceSeconds(value).replace(" /km", "")}
                  width={48}
                />
                <Tooltip
                  cursor={{ stroke: "rgba(148,163,184,0.2)", strokeDasharray: "3 3" }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const point = payload[0]?.payload as PacePoint | undefined;
                    if (!point) return null;
                    return (
                      <div className="rounded-lg border border-white/15 bg-[#090E18]/95 px-3 py-2 shadow-2xl backdrop-blur-xl">
                        <p className="font-display text-[9px] uppercase tracking-[0.16em] text-mist">
                          {formatDateKey(point.date)}
                        </p>
                        <p className="mt-1 font-display text-[13px] font-semibold" style={{ color }}>
                          {point.pace}
                        </p>
                        <p className="mt-0.5 text-[10px] text-mist">
                          {formatDistanceKm(point.distanceKm)} · {formatNumber(point.durationMinutes)} min
                        </p>
                      </div>
                    );
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="paceSeconds"
                  name="Pace"
                  stroke={color}
                  strokeWidth={2}
                  dot={{ r: 2.4, fill: color, strokeWidth: 0 }}
                  activeDot={{ r: 4, fill: color, stroke: "#080B12", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 flex items-center justify-between pl-8 text-[9px] uppercase tracking-[0.12em] text-mist/55">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-3 rounded-full" style={{ background: color }} />
              {type === "run" ? "Running" : "Walking"} pace
            </span>
            <span className="normal-case tracking-normal text-mist/40">{data.length} points</span>
          </div>
        </>
      ) : (
        <div className="mt-3 grid place-items-center rounded-lg border border-dashed border-white/[0.08] bg-white/[0.01] px-4 py-10 text-center">
          <Gauge className="h-5 w-5 text-mist/30" />
          <p className="mt-2 text-[11px] text-mist/60">
            No timed {type === "run" ? "runs" : "walks"} yet. Add a duration when logging.
          </p>
        </div>
      )}
    </div>
  );
}

function RangeStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
      <p className="text-[8px] uppercase tracking-[0.14em] text-mist/50">{label}</p>
      <p className="mt-1 font-display text-[15px] font-semibold" style={{ color }}>
        {value}
      </p>
    </div>
  );
}

function HeatmapPanel({ workouts }: { workouts: import("@/domain/types").Workout[] }) {
  const cells = useMemo(() => buildHeatmap(workouts, 26), [workouts]);
  const first = cells[0]?.date ?? todayKey();
  const weekdayOffset = (new Date(`${first}T12:00:00`).getDay() + 6) % 7;
  const activeCells = cells.filter((cell) => cell.level > 0).length;
  const totalVolume = cells.reduce((sum, cell) => sum + cell.count, 0);

  return (
    <div className="panel p-4 sm:p-5">
      <div className="panel-inner">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Training Heatmap</p>
            <p className="mt-1 text-[11px] text-mist">
              Last 26 weeks · {activeCells} active days · {formatNumber(totalVolume)} volume
            </p>
          </div>
          <span className="hud-chip">6 months</span>
        </div>

        <div className="mt-4 overflow-x-auto pb-1 no-scrollbar">
          <div
            className="grid gap-[3px]"
            style={{
              gridTemplateRows: "repeat(7, 10px)",
              gridAutoFlow: "column",
              gridAutoColumns: "10px",
            }}
            aria-label="Training activity heatmap"
          >
            {Array.from({ length: weekdayOffset }).map((_, index) => (
              <span key={`pad-${index}`} className="h-2.5 w-2.5" aria-hidden />
            ))}
            {cells.map((cell) => (
              <span
                key={cell.date}
                title={cell.label}
                className="h-2.5 w-2.5 rounded-[2px] transition hover:ring-1 hover:ring-cyan/60"
                style={{ background: HEATMAP_COLORS[cell.level] }}
              />
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[9px] uppercase tracking-[0.12em] text-mist/45">
          <span className="flex items-center gap-1.5">
            Mon
            <span className="ml-1 flex items-center gap-[3px]">
              {HEATMAP_COLORS.map((color, index) => (
                <span
                  key={index}
                  className="h-2.5 w-2.5 rounded-[2px]"
                  style={{ background: color }}
                />
              ))}
            </span>
            Sun
          </span>
          <span>Less → More intensity</span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <MiniMetric label="Today" value={cells[cells.length - 1]?.count ? "Active" : "Rest"} />
          <MiniMetric label="Active days" value={formatNumber(activeCells)} />
          <MiniMetric label="Volume" value={formatNumber(totalVolume)} />
        </div>
      </div>
    </div>
  );
}

function ConsistencyPanel({
  rangeLabel,
  consistency,
  activeDays,
  range,
  currentStreak,
  longestStreak,
  monthlyMax,
}: {
  rangeLabel: string;
  consistency: number;
  activeDays: number;
  range: number;
  currentStreak: number;
  longestStreak: number;
  monthlyMax: number;
}) {
  return (
    <div className="panel p-4 sm:p-5">
      <div className="panel-inner flex h-full flex-col">
        <div>
          <p className="eyebrow">Discipline Index</p>
          <p className="mt-1 text-[11px] text-mist">{rangeLabel}</p>
        </div>

        <div className="mt-4 flex items-center gap-4">
          <ProgressRing value={consistency} size={104} strokeWidth={6} color="#22C55E">
            <div className="text-center">
              <p className="font-display text-lg font-bold leading-none text-ice">
                {Math.round(consistency)}%
              </p>
              <p className="mt-1 text-[7px] uppercase tracking-[0.14em] text-mist/55">trained</p>
            </div>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] leading-relaxed text-mist">
              <span className="font-display text-sm font-semibold text-ice">{activeDays}</span> of{" "}
              {range} days contain recorded activity.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="hud-chip">{range - activeDays} rest days</span>
              <span className="hud-chip">{Math.round((activeDays / 7) * 10) / 10}/wk avg</span>
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          <ScoreRow label="Current streak" value={`${currentStreak} days`} color="#F97316" />
          <ScoreRow label="Longest streak" value={`${longestStreak} days`} color="#EAB308" />
          <ScoreRow label="Best active month" value={`${monthlyMax} days`} color="#22C55E" />
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.12em]">
            <span className="text-mist/55">Monthly peak progress</span>
            <span className="text-mist/70">{Math.min(100, Math.round((monthlyMax / 20) * 100))}%</span>
          </div>
          <ProgressBar
            value={Math.min(100, (monthlyMax / 20) * 100)}
            color="#22C55E"
            height="xs"
            className="mt-1.5"
            showShimmer={false}
            label="Best month toward 20 active days"
          />
        </div>
      </div>
    </div>
  );
}

function ScoreRow({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2">
      <span className="text-[10px] uppercase tracking-[0.1em] text-mist/60">{label}</span>
      <span className="font-display text-[11px] font-semibold" style={{ color }}>
        {value}
      </span>
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-black/15 px-2 py-2 text-center">
      <p className="font-display text-[11px] font-semibold text-ice">{value}</p>
      <p className="mt-0.5 text-[7.5px] uppercase tracking-[0.12em] text-mist/50">{label}</p>
    </div>
  );
}

function MonthlyPanel({
  monthly,
}: {
  monthly: ReturnType<typeof buildMonthlySeries>;
}) {
  const totalActive = monthly.reduce((sum, point) => sum + point.activeDays, 0);
  return (
    <div className="panel p-4 sm:p-5">
      <div className="panel-inner">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Monthly Breakdown</p>
            <p className="mt-1 text-[11px] text-mist">
              {totalActive} active days across the last six months
            </p>
          </div>
          <span className="hud-chip flex items-center gap-1">
            <Calendar className="h-3 w-3" /> 6M
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[500px] border-collapse text-left">
            <thead>
              <tr className="text-[8.5px] uppercase tracking-[0.14em] text-mist/45">
                <th className="pb-2 font-medium">Month</th>
                <th className="pb-2 text-right font-medium">Active</th>
                <th className="pb-2 text-right font-medium">Gym</th>
                <th className="pb-2 text-right font-medium">Distance</th>
                <th className="pb-2 text-right font-medium">Pushups</th>
                <th className="pb-2 text-right font-medium">Pullups</th>
              </tr>
            </thead>
            <tbody>
              {monthly.map((point) => (
                <tr key={point.month} className="border-t border-white/[0.045]">
                  <td className="py-2.5 text-[11px] font-medium text-ice">
                    {monthLabel(point.month)}
                  </td>
                  <td className="py-2.5 text-right font-display text-[11px] text-cyan">
                    {formatNumber(point.activeDays)}
                  </td>
                  <td className="py-2.5 text-right font-display text-[11px] text-emerald-400">
                    {formatNumber(point.gymDays)}
                  </td>
                  <td className="py-2.5 text-right font-display text-[11px] text-orange-400">
                    {formatDistanceKm(point.distanceKm)}
                  </td>
                  <td className="py-2.5 text-right font-display text-[11px] text-mist/80">
                    {formatNumber(point.pushups)}
                  </td>
                  <td className="py-2.5 text-right font-display text-[11px] text-[#A78BFA]">
                    {formatNumber(point.pullups)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {monthly.slice(-3).map((point) => (
            <div key={point.month} className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-2 py-2">
              <p className="text-[8px] uppercase tracking-[0.12em] text-mist/45">{point.label}</p>
              <p className="mt-1 font-display text-[12px] font-semibold text-ice">
                {point.activeDays} <span className="text-[8px] font-normal text-mist/50">days</span>
              </p>
              <ProgressBar
                value={Math.min(100, (point.activeDays / 31) * 100)}
                color="#38BDF8"
                height="xs"
                className="mt-1.5"
                showShimmer={false}
                label={`${point.label} active days`}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function RecordsPanel({
  bestPushups,
  bestPullups,
  bestRun,
  bestWalk,
  bestMonth,
  bestGymMonth,
  lifetimeVolume,
  totalPushups,
  totalPullups,
  totalGymDays,
  totalDistanceKm,
  totalSteps,
  totalRunDays,
  totalWalkDays,
}: {
  bestPushups: { date: string; value: number };
  bestPullups: { date: string; value: number };
  bestRun: { date: string; value: number };
  bestWalk: { date: string; value: number };
  bestMonth: { label: string; value: number };
  bestGymMonth: { label: string; value: number };
  lifetimeVolume: number;
  totalPushups: number;
  totalPullups: number;
  totalGymDays: number;
  totalDistanceKm: number;
  totalSteps: number;
  totalRunDays: number;
  totalWalkDays: number;
}) {
  return (
    <div className="panel p-4 sm:p-5">
      <div className="panel-inner">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Personal Records</p>
            <p className="mt-1 text-[11px] text-mist">Lifetime highs and totals</p>
          </div>
          <Activity className="h-4 w-4 text-cyan/70" />
        </div>

        <div className="mt-4 space-y-2">
          <RecordRow
            label="Best pushup day"
            value={bestPushups.value > 0 ? `${formatNumber(bestPushups.value)} reps` : "—"}
            hint={bestPushups.date ? formatDateKey(bestPushups.date) : "No records yet"}
            color="#38BDF8"
          />
          <RecordRow
            label="Best pullup day"
            value={bestPullups.value > 0 ? `${formatNumber(bestPullups.value)} reps` : "—"}
            hint={bestPullups.date ? formatDateKey(bestPullups.date) : "No records yet"}
            color="#A78BFA"
          />
          <RecordRow
            label="Longest run day"
            value={bestRun.value > 0 ? formatDistanceKm(bestRun.value) : "—"}
            hint={bestRun.date ? formatDateKey(bestRun.date) : "No records yet"}
            color="#F97316"
          />
          <RecordRow
            label="Longest walk day"
            value={bestWalk.value > 0 ? formatDistanceKm(bestWalk.value) : "—"}
            hint={bestWalk.date ? formatDateKey(bestWalk.date) : "No records yet"}
            color="#14B8A6"
          />
          <RecordRow
            label="Most active month"
            value={`${bestMonth.value} days`}
            hint={bestMonth.value > 0 ? bestMonth.label : "No records yet"}
            color="#22C55E"
          />
          <RecordRow
            label="Most gym days in a month"
            value={`${bestGymMonth.value} days`}
            hint={bestGymMonth.value > 0 ? bestGymMonth.label : "No records yet"}
            color="#EAB308"
          />
        </div>

        <div className="mt-4 rounded-lg border border-white/[0.06] bg-black/20 p-3">
          <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.12em]">
            <span className="text-mist/55">Lifetime distribution</span>
            <span className="text-mist/70">{formatNumber(lifetimeVolume)} reps</span>
          </div>
          <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-white/[0.05]">
            <span
              className="h-full"
              style={{
                width: `${lifetimeVolume > 0 ? (totalPushups / lifetimeVolume) * 100 : 0}%`,
                background: "#38BDF8",
              }}
            />
            <span
              className="h-full"
              style={{
                width: `${lifetimeVolume > 0 ? (totalPullups / lifetimeVolume) * 100 : 0}%`,
                background: "#A78BFA",
              }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[9px] text-mist/55">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan" />
              {formatNumber(totalPushups)} pushups
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#A78BFA]" />
              {formatNumber(totalPullups)} pullups
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {formatNumber(totalGymDays)} gym days
            </span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-orange-400/15 bg-orange-400/[0.04] px-3 py-2.5">
            <p className="text-[8px] uppercase tracking-[0.14em] text-mist/50">Lifetime distance</p>
            <p className="mt-1 font-display text-[14px] font-semibold text-orange-300">
              {formatDistanceKm(totalDistanceKm)}
            </p>
            <p className="mt-0.5 text-[9px] text-mist/50">
              {totalRunDays} run · {totalWalkDays} walk days
            </p>
          </div>
          <div className="rounded-lg border border-teal-400/15 bg-teal-400/[0.04] px-3 py-2.5">
            <p className="text-[8px] uppercase tracking-[0.14em] text-mist/50">Lifetime steps</p>
            <p className="mt-1 font-display text-[14px] font-semibold text-teal-300">
              {formatNumber(totalSteps)}
            </p>
            <p className="mt-0.5 text-[9px] text-mist/50">derived from height &amp; activity</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function RecordRow({
  label,
  value,
  hint,
  color,
}: {
  label: string;
  value: string;
  hint: string;
  color: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/[0.045] pb-2 last:border-0 last:pb-0">
      <div className="min-w-0">
        <p className="truncate text-[11px] text-ice">{label}</p>
        <p className="mt-0.5 text-[9px] uppercase tracking-[0.08em] text-mist/40">{hint}</p>
      </div>
      <span className="shrink-0 font-display text-[11px] font-semibold" style={{ color }}>
        {value}
      </span>
    </div>
  );
}
