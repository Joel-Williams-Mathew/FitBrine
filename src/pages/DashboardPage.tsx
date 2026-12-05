import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Anchor,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  Gauge,
  PersonStanding,
  Plus,
  Route,
  Sparkles,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { ACHIEVEMENTS } from "@/domain/achievements";
import { evaluateAllAchievements } from "@/domain/achievementEngine";
import { calculateRankIndex, getRankProgress } from "@/domain/rankEngine";
import { getTripleThreatDates, sortWorkoutsNewest } from "@/domain/stats";
import { formatDistanceKm } from "@/domain/stride";
import type { ActivityType } from "@/domain/types";
import { greeting, todayLabel } from "@/lib/dates";
import { formatNumber } from "@/lib/utils";
import { RankCard } from "@/components/hunter/RankCard";
import { HunterIdentityCard } from "@/components/hunter/HunterIdentityCard";
import { MetricProgressPanel } from "@/components/hunter/MetricProgressPanel";
import { TodayDirective } from "@/components/hunter/TodayDirective";
import { SystemBanner } from "@/components/hunter/SystemBanner";
import { AchievementPreview } from "@/components/hunter/AchievementPreview";
import { RecentActivity } from "@/components/hunter/RecentActivity";
import { SystemFeed } from "@/components/hunter/SystemFeed";
import { WeeklyTargetsPanel } from "@/components/hunter/WeeklyTargetsPanel";
import { ProgressionChart } from "@/components/charts/ProgressionChart";
import { StatCard } from "@/components/ui/StatCard";
import { Button } from "@/components/ui/Button";
import { WorkoutFormModal } from "@/components/workout/WorkoutFormModal";

export function DashboardPage() {
  const { snapshot, notifications, loading } = useHunter();
  const navigate = useNavigate();
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const [preset, setPreset] = useState<ActivityType | undefined>(undefined);

  const progress = useMemo(
    () => (snapshot ? getRankProgress(snapshot.stats) : null),
    [snapshot],
  );

  const achievementStates = useMemo(() => {
    if (!snapshot) return [];
    const unlockedMap = new Map(
      snapshot.userAchievements.map((entry) => [entry.achievementId, entry.unlockedAt]),
    );
    return evaluateAllAchievements(
      ACHIEVEMENTS,
      {
        stats: snapshot.stats,
        rankIndex: calculateRankIndex(snapshot.stats),
        tripleThreatDates: getTripleThreatDates(snapshot.workouts),
      },
      unlockedMap,
    );
  }, [snapshot]);

  const recentWorkouts = useMemo(
    () => (snapshot ? sortWorkoutsNewest(snapshot.workouts) : []),
    [snapshot],
  );

  if (loading || !snapshot || !progress) return null;

  const stage = progress.currentStage;
  const openQuickAdd = (type?: ActivityType) => {
    setPreset(type);
    setWorkoutOpen(true);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-2">
            <span className="h-1 w-1 rounded-full bg-cyan shadow-[0_0_8px_2px_rgba(56,189,248,0.6)]" />
            Hunter Dashboard // {stage.mainRank}-Rank {stage.subrank}
          </p>
          <h1 className="mt-2 font-display text-[22px] font-semibold tracking-tight text-ice sm:text-[27px]">
            {greeting()},{" "}
            <span className="text-cyan" style={{ textShadow: "0 0 30px rgba(56,189,248,0.35)" }}>
              {snapshot.profile.username}
            </span>
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] uppercase tracking-[0.12em] text-mist/60">
            <span>{todayLabel()}</span>
            <span className="text-mist/25">·</span>
            <span className="flex items-center gap-1">
              <Flame className="h-3 w-3 text-orange-400" /> {snapshot.stats.currentStreak} day streak
            </span>
            <span className="text-mist/25">·</span>
            <span>
              {snapshot.stats.totalActiveDays} active days recorded
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            className="flex-1 whitespace-nowrap px-3 text-[12px] sm:flex-none sm:px-4 sm:text-[13px]"
            onClick={() => navigate("/rank")}
          >
            <Gauge className="h-4 w-4" /> Rank Record
          </Button>
          <Button
            onClick={() => openQuickAdd()}
            className="flex-1 whitespace-nowrap px-3 text-[12px] sm:flex-none sm:px-4 sm:text-[13px]"
          >
            <Plus className="h-4 w-4" /> Quick Add Workout
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.08fr_1fr]">
        <HunterIdentityCard profile={snapshot.profile} snapshot={snapshot} />
        <RankCard progress={progress} />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Pushups"
          value={snapshot.stats.totalPushups}
          icon={PersonStanding}
          accent="#38BDF8"
          footer={`${formatNumber(progress.metrics[0]?.remaining ?? 0)} to next threshold`}
        />
        <StatCard
          label="Total Pullups"
          value={snapshot.stats.totalPullups}
          icon={Anchor}
          accent="#A78BFA"
          footer={`${formatNumber(progress.metrics[1]?.remaining ?? 0)} to next threshold`}
        />
        <StatCard
          label="Gym Days"
          value={snapshot.stats.totalGymDays}
          icon={Dumbbell}
          accent="#22C55E"
          footer={`${formatNumber(progress.metrics[2]?.remaining ?? 0)} to next · 30 XP each`}
        />
        <StatCard
          label="Distance"
          value={formatDistanceKm(snapshot.stats.totalDistanceKm)}
          icon={Route}
          accent="#F97316"
          footer={`${snapshot.stats.totalRunDays} run · ${snapshot.stats.totalWalkDays} walk days`}
        />
        <StatCard
          label="Steps"
          value={formatNumber(snapshot.stats.totalSteps)}
          icon={Footprints}
          accent="#14B8A6"
          footer={`${snapshot.stats.totalWorkouts} workouts logged`}
        />
        <StatCard
          label="Current Streak"
          value={snapshot.stats.currentStreak}
          suffix="days"
          icon={Flame}
          accent="#F97316"
          emphasis
          footer={`Longest: ${snapshot.stats.longestStreak} days`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <MetricProgressPanel progress={progress} />
        <TodayDirective
          workouts={snapshot.workouts}
          stats={snapshot.stats}
          onQuickAdd={openQuickAdd}
        />
      </div>

      <WeeklyTargetsPanel
        targets={snapshot.settings.weeklyTargets}
        workouts={snapshot.workouts}
      />

      <SystemBanner snapshot={snapshot} />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="panel p-4 sm:p-5 xl:col-span-2">
          <div className="panel-inner">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Progression Overview</p>
                <p className="mt-1 text-[11px] text-mist">Pushup &amp; pullup volume · last 6 months</p>
              </div>
              <Link
                to="/stats"
                className="focus-ring inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-mist transition hover:text-cyan"
              >
                Full analytics <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="mt-3">
              <ProgressionChart workouts={snapshot.workouts} />
            </div>
          </div>
        </div>
        <RecentActivity workouts={recentWorkouts} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.6fr]">
        <AchievementPreview states={achievementStates} />
        <SystemFeed notifications={notifications} />
      </div>

      <div className="flex flex-col items-center justify-between gap-2 rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-3 text-center sm:flex-row sm:text-left">
        <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-mist/45">
          <Sparkles className="h-3 w-3 text-violet/70" />
          Next ascension:{" "}
          <span className="text-mist/70">
            {progress.isMax
              ? "Unmeasurable classification"
              : `${progress.nextStage?.mainRank}-Rank ${progress.nextStage?.subrank}`}
          </span>
        </p>
        <Link
          to="/rank"
          className="text-[10px] font-medium uppercase tracking-[0.14em] text-cyan/80 transition hover:text-cyan"
        >
          Review requirements →
        </Link>
      </div>

      <WorkoutFormModal
        open={workoutOpen}
        onClose={() => setWorkoutOpen(false)}
        presetType={preset}
      />
    </div>
  );
}
