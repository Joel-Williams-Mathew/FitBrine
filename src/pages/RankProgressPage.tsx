import { useMemo } from "react";
import type { CSSProperties } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Crown,
  History,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import {
  MAIN_RANK_ORDER,
  MAIN_RANKS,
  RANK_STAGES,
  UNMEASURABLE,
  type MainRank,
  type RankStage,
} from "@/domain/ranks";
import { getRankProgress } from "@/domain/rankEngine";
import { formatDateTime } from "@/lib/dates";
import { formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { RankCard } from "@/components/hunter/RankCard";
import { MetricProgressPanel } from "@/components/hunter/MetricProgressPanel";
import { RankCrest } from "@/components/brand/RankCrest";
import { RuneCircle } from "@/components/brand/RuneCircle";

export function RankProgressPage() {
  const { snapshot } = useHunter();

  const progress = useMemo(
    () => (snapshot ? getRankProgress(snapshot.stats) : null),
    [snapshot],
  );

  if (!snapshot || !progress) return null;
  const currentIndex = progress.currentIndex;
  const stage = progress.currentStage;

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        eyebrow="Hunter Assessment Matrix"
        title="Rank Progress"
        description="Six divisions. Four subranks each. Advancement requires total pushups, total pullups and total gym days to satisfy every threshold at once."
      />

      <div className="grid gap-4 xl:grid-cols-[1.08fr_1fr]">
        <RankCard progress={progress} />
        <MetricProgressPanel progress={progress} />
      </div>

      <div className="panel relative overflow-hidden p-4 sm:p-5">
        <div className="panel-inner">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="eyebrow flex items-center gap-2">
                <History className="h-3 w-3" /> Promotion Record
              </p>
              <p className="mt-1 text-[11px] text-mist">
                Every assessment change is written to the Hunter archive.
              </p>
            </div>
            <span className="hud-chip">
              {snapshot.rankHistory.length}{" "}
              {snapshot.rankHistory.length === 1 ? "event" : "events"}
            </span>
          </div>
          {snapshot.rankHistory.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-white/10 px-3 py-4 text-center text-[11px] text-mist/55">
              No promotions recorded yet. Meet all three requirements for E-Rank Trainee to awaken
              the first rank event.
            </p>
          ) : (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {snapshot.rankHistory.slice(0, 6).map((entry) => {
                const isPromotion = entry.newStageIndex > entry.previousStageIndex;
                const entryStage = RANK_STAGES[entry.newStageIndex];
                const Icon = isPromotion ? ArrowUpRight : ArrowDownRight;
                return (
                  <div
                    key={entry.id}
                    className="min-w-[196px] rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <Icon className={`h-3 w-3 ${isPromotion ? "text-emerald-400" : "text-red-300"}`} />
                      <p className="text-[10px] font-medium text-ice">
                        {entry.newRank}-Rank {entry.newSubrank}
                      </p>
                    </div>
                    <p className="mt-1 text-[9px] uppercase tracking-[0.08em] text-mist/45">
                      from {entry.previousRank}-Rank {entry.previousSubrank}
                    </p>
                    <p className="mt-1.5 text-[8.5px] uppercase tracking-[0.08em] text-mist/35">
                      {formatDateTime(entry.promotionDate)}
                    </p>
                    {entryStage ? (
                      <span className="mt-1 inline-block h-0.5 w-8 rounded-full" style={{ background: entryStage.color }} />
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-1">
        <p className="eyebrow">Complete Hierarchy</p>
        <span className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.1em] text-emerald-400/80">
          <Check className="h-3 w-3" /> Cleared
        </span>
        <span className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.1em] text-cyan">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan shadow-[0_0_8px_2px_rgba(56,189,248,0.5)]" /> Current
        </span>
        <span className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.1em] text-mist/45">
          <Lock className="h-3 w-3" /> Locked
        </span>
        <span className="ml-auto text-[9px] uppercase tracking-[0.1em] text-mist/35">
          Stage {currentIndex + 1} of 24
        </span>
      </div>

      <div className="space-y-3">
        {MAIN_RANK_ORDER.map((mainRank) => (
          <DivisionBlock
            key={mainRank}
            mainRank={mainRank}
            currentIndex={currentIndex}
            currentStage={stage}
          />
        ))}
      </div>

      <UnmeasurableCard />

      <div className="rounded-xl border border-white/[0.05] bg-white/[0.015] px-4 py-3 text-[10px] leading-relaxed text-mist/50">
        Rank is calculated exclusively from lifetime pushups, pullups and unique gym dates. XP,
        achievements and account level never affect this assessment. Editing or deleting a workout
        triggers an immediate recalculation.
      </div>
    </div>
  );
}

function DivisionBlock({
  mainRank,
  currentIndex,
  currentStage,
}: {
  mainRank: MainRank;
  currentIndex: number;
  currentStage: RankStage;
}) {
  const meta = MAIN_RANKS[mainRank];
  const stages = RANK_STAGES.filter((stage) => stage.mainRank === mainRank);
  const completed = stages.filter((stage) => stage.index <= currentIndex).length;
  const isCurrentDivision = currentStage.mainRank === mainRank;

  return (
    <section
      className="panel overflow-hidden"
      style={
        {
          "--division-color": meta.color,
        } as CSSProperties
      }
    >
      <div className="panel-inner">
        <div
          className="flex flex-col gap-2 border-b border-white/[0.06] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
          style={{
            background: isCurrentDivision
              ? `linear-gradient(90deg, ${meta.color}12, transparent 70%)`
              : "transparent",
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="font-display text-2xl font-bold leading-none"
              style={{ color: meta.color, textShadow: `0 0 24px ${meta.color}44` }}
            >
              {meta.key}
            </span>
            <div>
              <p className="font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-ice">
                {meta.division}
              </p>
              <p className="mt-0.5 text-[10px] text-mist/55">{meta.description}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hud-chip">
              {completed} / 4 cleared
            </span>
            {isCurrentDivision ? (
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[8px] font-semibold uppercase tracking-[0.12em]"
                style={{ borderColor: `${meta.color}44`, color: meta.color, background: `${meta.color}0d` }}
              >
                <ShieldCheck className="h-3 w-3" /> Active Division
              </span>
            ) : null}
          </div>
        </div>

        <div className="divide-y divide-white/[0.04]">
          {stages.map((stage) => {
            const isCurrent = stage.index === currentIndex;
            const isCleared = stage.index < currentIndex;
            const isLocked = stage.index > currentIndex;
            return (
              <div
                key={stage.id}
                className="relative grid gap-3 px-4 py-3 transition sm:grid-cols-[40px_1fr_auto] sm:items-center sm:px-5"
                style={
                  isCurrent
                    ? {
                        background: `linear-gradient(90deg, ${stage.color}12, transparent 62%)`,
                      }
                    : undefined
                }
              >
                {isCurrent ? (
                  <span
                    className="absolute inset-y-0 left-0 w-px"
                    style={{ background: stage.color, boxShadow: `0 0 12px ${stage.color}` }}
                  />
                ) : null}
                <div className="flex items-center gap-2">
                  <span className="font-display text-[10px] text-mist/35">
                    {String(stage.index + 1).padStart(2, "0")}
                  </span>
                  <span
                    className="grid h-6 w-6 place-items-center rounded-md border"
                    style={{
                      borderColor: isLocked ? "rgba(148,163,184,0.1)" : `${stage.color}44`,
                      background: isCleared
                        ? "rgba(34,197,94,0.08)"
                        : isCurrent
                          ? `${stage.color}16`
                          : "transparent",
                      color: isCleared ? "#22C55E" : isCurrent ? stage.color : "#64748B",
                    }}
                  >
                    {isCleared ? <Check className="h-3.5 w-3.5" /> : isLocked ? <Lock className="h-3 w-3" /> : <ChevronRight className="h-3.5 w-3.5" />}
                  </span>
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className="font-display text-[12px] font-semibold uppercase tracking-[0.08em]"
                      style={{ color: isLocked ? "#9CA3AF" : isCurrent ? stage.color : "#E5E7EB" }}
                    >
                      {stage.subrank}
                    </p>
                    {isCurrent ? (
                      <span
                        className="rounded-full border px-1.5 py-0.5 text-[7.5px] font-semibold uppercase tracking-[0.12em]"
                        style={{ borderColor: `${stage.color}44`, color: stage.color, background: `${stage.color}0d` }}
                      >
                        Current
                      </span>
                    ) : null}
                    {isCleared ? (
                      <span className="text-[8px] font-medium uppercase tracking-[0.12em] text-emerald-400/70">
                        Cleared
                      </span>
                    ) : null}
                    {isLocked ? (
                      <span className="text-[8px] font-medium uppercase tracking-[0.12em] text-mist/30">
                        Locked
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <Requirement label="Pushups" value={stage.pushups} />
                    <Requirement label="Pullups" value={stage.pullups} />
                    <Requirement label="Gym days" value={stage.gymDays} />
                  </div>
                </div>

                <div className="hidden items-center gap-2 sm:flex">
                  {isCurrent ? <RankCrest stage={stage} size={34} /> : null}
                  <div className="w-16 text-right">
                    <p className="font-display text-[9px] uppercase tracking-[0.1em] text-mist/40">
                      Stage
                    </p>
                    <p className="font-display text-[12px] font-semibold" style={{ color: isLocked ? "#64748B" : stage.color }}>
                      {stage.subdivision}/4
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Requirement({ label, value }: { label: string; value: number }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-[8px] uppercase tracking-[0.1em] text-mist/40">{label}</span>
      <span className="font-display text-[10px] font-medium text-mist/75">{formatNumber(value)}</span>
    </span>
  );
}

function UnmeasurableCard() {
  return (
    <section
      className="relative overflow-hidden rounded-2xl border p-5 sm:p-7"
      style={{
        borderColor: `${UNMEASURABLE.color}88`,
        background:
          "linear-gradient(135deg, rgba(24,8,42,0.96), rgba(8,6,16,0.98) 52%, rgba(32,8,54,0.9))",
        boxShadow: "0 30px 100px -40px rgba(88,28,135,0.9), inset 0 1px 0 rgba(168,85,247,0.16)",
      }}
    >
      <div className="pointer-events-none absolute -right-12 -top-24 h-80 w-80 opacity-60">
        <RuneCircle color={UNMEASURABLE.accent} className="h-full w-full" />
      </div>
      <div
        className="pointer-events-none absolute -left-20 bottom-0 h-56 w-56 rounded-full opacity-30 blur-3xl motion-safe:animate-pulse-soft"
        style={{ background: UNMEASURABLE.accent }}
      />
      <div className="relative grid gap-6 lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/30 bg-red-500/[0.08] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-red-300">
            <AlertTriangle className="h-3 w-3" /> System Error
          </span>
          <div className="mt-5 flex items-end gap-3">
            <p className="font-display text-5xl font-bold leading-none text-[#A855F7] text-glow-violet sm:text-6xl">
              ???
            </p>
            <p className="pb-1 font-display text-sm font-semibold uppercase tracking-[0.22em] text-purple-100/80">
              The Unmeasurable
            </p>
          </div>
          <p className="mt-4 rounded-lg border border-purple-400/15 bg-black/25 px-3.5 py-3 font-display text-[10px] uppercase leading-relaxed tracking-[0.08em] text-purple-200/70">
            {UNMEASURABLE.message}
          </p>
          <p className="mt-3 text-[11px] leading-relaxed text-purple-100/45">
            {UNMEASURABLE.detail} This classification cannot be selected, purchased or awarded. Its
            unlock mechanism is intentionally not implemented.
          </p>
        </div>

        <div className="relative rounded-xl border border-purple-400/15 bg-black/25 p-4 sm:p-5">
          <div className="flex items-center justify-center gap-4">
            <div className="relative">
              <RuneCircle color={UNMEASURABLE.accent} className="absolute -inset-4 h-[calc(100%+32px)] w-[calc(100%+32px)] opacity-50" />
              <div className="relative grid h-20 w-20 place-items-center rounded-full border border-purple-500/30 bg-[#180827]">
                <Crown className="h-9 w-9 text-purple-400/70" strokeWidth={1.2} />
                <Lock className="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-[#080B12] p-0.5 text-purple-300" />
              </div>
            </div>
            <div>
              <p className="font-display text-[11px] uppercase tracking-[0.18em] text-purple-200/80">
                Assessment Failed
              </p>
              <p className="mt-1 text-[10px] text-purple-100/45">Beyond measurable parameters</p>
              <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-purple-400/25 bg-purple-500/[0.08] px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[0.13em] text-purple-300">
                <Sparkles className="h-2.5 w-2.5" /> Sealed
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-2">
            <StatusRow label="Classification" value={UNMEASURABLE.classification} />
            <StatusRow label="Subdivisions" value={UNMEASURABLE.subdivisions} />
            <StatusRow label="Progression" value={UNMEASURABLE.progression} />
            <StatusRow label="System status" value={UNMEASURABLE.status} />
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-[0.12em] text-red-300/60">
            <AlertTriangle className="h-2.5 w-2.5" /> Error 000 — Limit Exceeded
          </p>
        </div>
      </div>
    </section>
  );
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-purple-400/[0.08] pb-2 text-[10px] last:border-0 last:pb-0">
      <span className="uppercase tracking-[0.1em] text-purple-100/35">{label}</span>
      <span className="text-right font-medium text-purple-100/70">{value}</span>
    </div>
  );
}
