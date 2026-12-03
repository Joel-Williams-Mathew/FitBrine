import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { AchievementState } from "@/domain/achievementEngine";
import { achievementTotals } from "@/domain/achievementEngine";
import { RARITIES } from "@/domain/achievements";
import { cn } from "@/lib/utils";
import { AchievementGlyph } from "@/components/brand/AchievementGlyph";
import { RarityBadge } from "@/components/brand/RarityBadge";
import { ProgressBar } from "@/components/ui/ProgressBar";

interface AchievementPreviewProps {
  states: AchievementState[];
  className?: string;
}

export function AchievementPreview({ states, className }: AchievementPreviewProps) {
  const unlocked = states
    .filter((state) => state.unlocked)
    .sort((a, b) => (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? ""));
  const locked = states
    .filter((state) => !state.unlocked && !state.def.secret)
    .sort((a, b) => b.percent - a.percent);
  const sealed = states.filter((state) => !state.unlocked && state.def.secret);
  const featured = [...unlocked, ...locked, ...sealed].slice(0, 3);
  const totals = achievementTotals(states);

  return (
    <div className={cn("panel flex flex-col p-4 sm:p-5", className)}>
      <div className="panel-inner flex h-full flex-col">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Achievements</p>
            <p className="mt-1 text-[11px] text-mist">
              {totals.unlocked} of {totals.total} records acquired
            </p>
          </div>
          <Link
            to="/achievements"
            className="focus-ring inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-mist transition hover:text-cyan"
          >
            View all <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="mt-4 grid flex-1 grid-cols-3 gap-2">
          {featured.map((state) => {
            const secretLocked = state.def.secret && !state.unlocked;
            const meta = RARITIES[state.def.rarity];
            return (
              <div
                key={state.def.id}
                className="relative flex flex-col items-center overflow-hidden rounded-xl border bg-white/[0.02] px-2 py-3 text-center"
                style={{
                  borderColor: state.unlocked ? `${meta.color}35` : "rgba(148,163,184,0.08)",
                }}
              >
                {state.unlocked ? (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-40 blur-2xl"
                    style={{ background: meta.color }}
                  />
                ) : null}
                <AchievementGlyph
                  icon={secretLocked ? "eye" : state.def.icon}
                  rarity={state.def.rarity}
                  size={46}
                  locked={!state.unlocked}
                />
                <p className="mt-2 line-clamp-2 min-h-[24px] text-[9.5px] font-semibold leading-tight text-ice">
                  {secretLocked ? "Sealed Record" : state.def.name}
                </p>
                <div className="mt-1.5">
                  <RarityBadge rarity={state.def.rarity} locked={!state.unlocked} />
                </div>
                {!state.unlocked && !secretLocked ? (
                  <ProgressBar
                    value={state.percent}
                    color={meta.color}
                    height="xs"
                    className="mt-2 w-full"
                    showShimmer={false}
                    label={`${state.def.name} progress`}
                  />
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.12em]">
            <span className="text-mist/55">Collection completed</span>
            <span className="text-mist/70">{totals.percent}%</span>
          </div>
          <ProgressBar value={totals.percent} color="#EAB308" height="xs" className="mt-1.5" />
        </div>
      </div>
    </div>
  );
}
