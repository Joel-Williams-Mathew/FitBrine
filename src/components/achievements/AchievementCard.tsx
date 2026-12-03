import type { CSSProperties } from "react";
import { Check, Lock, Sparkles } from "lucide-react";
import type { AchievementState } from "@/domain/achievementEngine";
import { RARITIES } from "@/domain/achievements";
import { cn } from "@/lib/utils";
import { AchievementGlyph } from "@/components/brand/AchievementGlyph";
import { RarityBadge } from "@/components/brand/RarityBadge";
import { ProgressBar } from "@/components/ui/ProgressBar";

interface AchievementCardProps {
  state: AchievementState;
  onClick: () => void;
}

export function AchievementCard({ state, onClick }: AchievementCardProps) {
  const secretLocked = state.def.secret && !state.unlocked;
  const meta = RARITIES[state.def.rarity];
  const unlockedDate = state.unlockedAt
    ? new Date(state.unlockedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-xl border p-4 text-left transition duration-300",
        state.unlocked
          ? "bg-[#0c1220]/90 hover:-translate-y-0.5"
          : "border-white/[0.06] bg-white/[0.018] hover:border-white/12 hover:bg-white/[0.03]",
      )}
      style={
        {
          "--rarity-color": meta.color,
          borderColor: state.unlocked ? `${meta.color}38` : undefined,
          boxShadow: state.unlocked
            ? `0 20px 50px -34px ${meta.color}, inset 0 1px 0 rgba(255,255,255,0.035)`
            : undefined,
        } as CSSProperties
      }
      aria-label={`${secretLocked ? "Sealed achievement" : state.def.name}. ${state.unlocked ? "Unlocked" : "Locked"}`}
    >
      {state.unlocked ? (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-25 transition-opacity duration-300 group-hover:opacity-40"
          style={{
            background: `radial-gradient(70% 100% at 50% 0%, ${meta.color}, transparent 70%)`,
          }}
        />
      ) : null}
      {secretLocked ? (
        <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-violet-deep/30 blur-3xl motion-safe:animate-pulse-soft" />
      ) : null}

      <div className="relative flex items-start justify-between gap-2">
        <RarityBadge rarity={state.def.rarity} locked={!state.unlocked} />
        <span
          className={cn(
            "grid h-6 w-6 place-items-center rounded-md border",
            state.unlocked
              ? "border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-300"
              : "border-white/8 text-mist/35",
          )}
        >
          {state.unlocked ? <Check className="h-3.5 w-3.5" /> : secretLocked ? <Sparkles className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
        </span>
      </div>

      <div className="relative mx-auto my-4">
        <AchievementGlyph
          icon={secretLocked ? "eye" : state.def.icon}
          rarity={state.def.rarity}
          size={74}
          locked={!state.unlocked}
          className="transition duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="relative flex flex-1 flex-col">
        <h3
          className={cn(
            "font-display text-[12px] font-semibold uppercase tracking-[0.08em]",
            state.unlocked ? "text-ice" : secretLocked ? "text-purple-200/70" : "text-ice/75",
          )}
        >
          {secretLocked ? "Sealed Record" : state.def.name}
        </h3>
        <p className="mt-1.5 line-clamp-2 min-h-[30px] text-[10.5px] leading-relaxed text-mist/65">
          {secretLocked ? "Condition classified by the System." : state.def.description}
        </p>

        <div className="mt-auto pt-3">
          {state.unlocked ? (
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-[8.5px] font-medium uppercase tracking-[0.12em] text-emerald-400/75">
                <Check className="h-2.5 w-2.5" /> Acquired
              </span>
              <span className="text-[8.5px] uppercase tracking-[0.08em] text-mist/35">{unlockedDate}</span>
            </div>
          ) : secretLocked ? (
            <div className="flex items-center justify-between border-t border-purple-400/10 pt-2.5">
              <span className="font-display text-[8px] uppercase tracking-[0.16em] text-purple-300/50">
                Sealed by system
              </span>
              <span className="font-display text-[9px] text-purple-300/35">???</span>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between text-[8.5px] uppercase tracking-[0.1em]">
                <span className="text-mist/40">Progress</span>
                <span style={{ color: meta.color }}>{Math.floor(state.percent)}%</span>
              </div>
              <ProgressBar
                value={state.percent}
                color={meta.color}
                height="xs"
                className="mt-1.5"
                showShimmer={false}
                label={`${state.def.name} progress`}
              />
            </div>
          )}
        </div>
      </div>
    </button>
  );
}
