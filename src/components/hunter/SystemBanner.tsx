import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Crown, Flame, MoonStar, Radio } from "lucide-react";
import { getRankProgress } from "@/domain/rankEngine";
import type { HunterSnapshot } from "@/domain/types";
import { getTodaySummary } from "@/domain/stats";
import { todayKey } from "@/lib/dates";
import { UNMEASURABLE } from "@/domain/ranks";
import { cn } from "@/lib/utils";

export function SystemBanner({ snapshot, className }: { snapshot: HunterSnapshot; className?: string }) {
  const progress = getRankProgress(snapshot.stats);
  const stage = progress.currentStage;
  const today = getTodaySummary(snapshot.workouts, todayKey());
  const nearPromotion = !progress.isMax && progress.readiness >= 75;

  let icon = Radio;
  let label = "System Notification";
  let title = "Daily directive pending";
  let message = "No activity detected today. Log any qualifying workout to protect your streak.";
  let href = "/workouts";
  let cta = "Log Workout";
  let accent = stage.color;

  if (progress.isMax) {
    icon = Crown;
    label = "Classification Limit";
    title = "Maximum measured rank reached";
    message = UNMEASURABLE.message;
    href = "/rank";
    cta = "View Record";
    accent = "#EAB308";
  } else if (nearPromotion) {
    icon = Crown;
    label = "Rank Up Available";
    title = `${Math.floor(progress.readiness)}% ascension readiness`;
    message = `Complete every outstanding requirement to reach ${progress.nextStage?.mainRank}-Rank ${progress.nextStage?.subrank}.`;
    href = "/rank";
    cta = "View Requirements";
    accent = "#EAB308";
  } else if (today.active) {
    icon = today.completeTrio ? Crown : Flame;
    label = "Daily Training Confirmed";
    title = today.completeTrio ? "Triple-threat protocol complete" : "Workout recorded. Streak protected.";
    const distanceNote =
      today.distanceKm > 0 ? ` · ${today.distanceKm.toFixed(2)} km covered` : "";
    message = `${today.pushups} pushups · ${today.pullups} pullups · ${today.gymSessions > 0 ? "1 gym day" : "no gym day"}${distanceNote} logged for today.`;
    href = "/workouts";
    cta = "Open Training Log";
    accent = today.completeTrio ? "#EAB308" : stage.color;
  } else if (snapshot.stats.totalWorkouts === 0) {
    icon = MoonStar;
    label = "Awaiting First Awakening";
    title = "The System is listening";
    message = "Record your first workout to generate a Hunter assessment and unlock your first achievement.";
    href = "/workouts";
    cta = "Begin Training";
    accent = "#38BDF8";
  }

  const Icon = icon;
  const style = { "--rank-color": accent } as CSSProperties;

  return (
    <div
      className={cn(
        "panel relative flex flex-col gap-4 overflow-hidden p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5",
        className,
      )}
      style={style}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-55"
        style={{
          background: `radial-gradient(80% 130% at 0% 50%, ${accent}17, transparent 58%)`,
        }}
      />
      {nearPromotion ? (
        <div
          className="pointer-events-none absolute -left-10 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full opacity-30 blur-3xl motion-safe:animate-pulse-soft"
          style={{ background: accent }}
        />
      ) : null}
      <div className="panel-inner flex items-center gap-3.5">
        <span
          className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl border"
          style={{
            borderColor: `${accent}38`,
            background: `${accent}10`,
            color: accent,
            boxShadow: `0 0 30px -14px ${accent}`,
          }}
        >
          <Icon className="h-5 w-5" strokeWidth={1.7} />
        </span>
        <div className="min-w-0">
          <p className="font-display text-[9px] font-semibold uppercase tracking-[0.22em]" style={{ color: accent }}>
            {label}
          </p>
          <p className="mt-1 text-[13px] font-semibold text-ice">{title}</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-mist/75">{message}</p>
        </div>
      </div>
      <Link
        to={href}
        className="panel-inner focus-ring group inline-flex shrink-0 items-center justify-center gap-1.5 self-stretch rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2.5 text-[11px] font-medium text-ice transition hover:border-cyan/30 hover:bg-cyan/[0.06] sm:self-auto"
      >
        {cta}
        <ChevronRight className="h-3.5 w-3.5 text-mist transition group-hover:translate-x-0.5 group-hover:text-cyan" />
      </Link>
    </div>
  );
}
