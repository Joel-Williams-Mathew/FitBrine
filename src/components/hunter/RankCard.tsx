import type { CSSProperties } from "react";
import { ShieldCheck, Sparkles } from "lucide-react";
import type { RankProgress } from "@/domain/rankEngine";
import { UNMEASURABLE } from "@/domain/ranks";
import { cn } from "@/lib/utils";
import { RankCrest } from "@/components/brand/RankCrest";
import { RuneCircle } from "@/components/brand/RuneCircle";
import { ProgressBar } from "@/components/ui/ProgressBar";

interface RankCardProps {
  progress: RankProgress;
  className?: string;
}

export function RankCard({ progress, className }: RankCardProps) {
  const stage = progress.currentStage;
  const style = { "--rank-color": stage.color } as CSSProperties;

  return (
    <div
      className={cn("panel rank-border relative overflow-hidden p-5 sm:p-6", className)}
      style={style}
    >
      <div className="pointer-events-none absolute inset-0 rank-aura opacity-90" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
      <span className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l border-t" style={{ borderColor: `${stage.color}55` }} />
      <span className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r border-t" style={{ borderColor: `${stage.color}55` }} />
      <span className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b border-l" style={{ borderColor: `${stage.color}55` }} />
      <span className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b border-r" style={{ borderColor: `${stage.color}55` }} />

      <div className="panel-inner">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Current Classification</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-mist/60">
              Official Hunter Assessment
            </p>
          </div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em]"
            style={{
              borderColor: `${stage.color}33`,
              background: `${stage.color}0d`,
              color: stage.color,
            }}
          >
            <ShieldCheck className="h-3 w-3" /> Verified
          </span>
        </div>

        <div className="mt-4 flex items-center gap-4 sm:mt-5 sm:gap-5">
          <div className="relative h-[104px] w-[104px] shrink-0 sm:h-[126px] sm:w-[126px]">
            <RuneCircle
              color={stage.color}
              className="absolute -inset-3 h-[calc(100%+24px)] w-[calc(100%+24px)] opacity-70 sm:-inset-4 sm:h-[calc(100%+32px)] sm:w-[calc(100%+32px)]"
            />
            <div className="absolute inset-0 grid place-items-center">
              <RankCrest stage={stage} size={100} className="sm:hidden" />
              <RankCrest stage={stage} size={122} className="hidden sm:block" />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <h2
              className="font-display text-[38px] font-bold uppercase leading-none tracking-[0.01em] sm:text-[52px]"
              style={{
                color: stage.color,
                textShadow: `0 0 48px ${stage.color}66`,
              }}
            >
              {stage.mainRank}-RANK
            </h2>
            <p className="mt-1.5 font-display text-[13px] font-semibold uppercase tracking-[0.2em] text-ice sm:text-base">
              {stage.subrank}
            </p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-mist/70">
              {stage.division}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="hud-chip">Stage {stage.index + 1} / 24</span>
              <span className="hud-chip">Subrank {stage.subdivision} / 4</span>
            </div>
          </div>
        </div>

        <div className="mt-5 rounded-lg border border-white/[0.06] bg-black/20 px-3.5 py-3">
          {progress.isMax ? (
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: stage.color }} />
              <div>
                <p className="text-[11px] font-medium text-ice">Maximum measured classification reached</p>
                <p className="mt-1 text-[10px] leading-relaxed text-mist/70">
                  {UNMEASURABLE.message}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.13em]">
                <span className="text-mist/70">Ascension readiness</span>
                <span className="font-display font-semibold" style={{ color: stage.color }}>
                  {Math.floor(progress.readiness)}%
                </span>
              </div>
              <ProgressBar value={progress.readiness} color={stage.color} className="mt-2" height="sm" />
              <p className="mt-2 text-[10px] text-mist/55">
                Next: {progress.nextStage?.mainRank}-Rank {progress.nextStage?.subrank} · all three
                requirements required
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
