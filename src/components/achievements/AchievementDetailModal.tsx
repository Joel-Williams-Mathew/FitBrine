import { Check, Lock, Sparkles } from "lucide-react";
import type { AchievementState } from "@/domain/achievementEngine";
import { achievementConditionText } from "@/domain/achievementEngine";
import { ACHIEVEMENT_CATEGORIES, RARITIES } from "@/domain/achievements";
import { formatNumber } from "@/lib/utils";
import { AchievementGlyph } from "@/components/brand/AchievementGlyph";
import { RarityBadge } from "@/components/brand/RarityBadge";
import { Modal } from "@/components/ui/Modal";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";

interface AchievementDetailModalProps {
  state: AchievementState | null;
  onClose: () => void;
}

export function AchievementDetailModal({ state, onClose }: AchievementDetailModalProps) {
  if (!state) return null;
  const secretLocked = state.def.secret && !state.unlocked;
  const meta = RARITIES[state.def.rarity];
  const category = ACHIEVEMENT_CATEGORIES.find((entry) => entry.key === state.def.category);
  const unlockedDate = state.unlockedAt
    ? new Date(state.unlockedAt).toLocaleDateString("en-US", {
        weekday: "short",
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <Modal
      open
      onClose={onClose}
      eyebrow={secretLocked ? "SEALED SYSTEM RECORD" : "ACHIEVEMENT RECORD"}
      title={secretLocked ? "Classified Entry" : state.def.name}
      subtitle={category?.description}
      accent={meta.color}
      size="md"
      footer={
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.12em] text-mist/45">
            <Sparkles className="h-3 w-3" /> Achievements never affect Hunter rank
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close record
          </Button>
        </div>
      }
    >
      <div className="relative overflow-hidden rounded-xl border border-white/[0.06] bg-black/20 px-5 py-6 text-center">
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            background: secretLocked
              ? "radial-gradient(60% 80% at 50% 0%, rgba(88,28,135,0.5), transparent 70%)"
              : `radial-gradient(60% 80% at 50% 0%, ${meta.color}22, transparent 70%)`,
          }}
        />
        <div className="relative">
          <AchievementGlyph
            icon={secretLocked ? "eye" : state.def.icon}
            rarity={state.def.rarity}
            size={118}
            locked={!state.unlocked}
            className="mx-auto"
          />
          <div className="mt-4 flex justify-center">
            <RarityBadge rarity={state.def.rarity} locked={!state.unlocked} />
          </div>
          <h3 className="mt-3 font-display text-xl font-semibold uppercase tracking-[0.08em] text-ice">
            {secretLocked ? "Sealed Record" : state.def.name}
          </h3>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-mist/70">
            {secretLocked ? "Condition classified by the System." : state.def.description}
          </p>
          {!secretLocked ? (
            <p className="mx-auto mt-2 max-w-sm text-[11px] italic leading-relaxed text-mist/45">
              &ldquo;{state.def.flavor}&rdquo;
            </p>
          ) : null}

          <div className="mt-4 flex justify-center">
            {state.unlocked ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/[0.07] px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
                <Check className="h-3 w-3" /> Unlocked {unlockedDate}
              </span>
            ) : secretLocked ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/25 bg-purple-500/[0.08] px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-purple-300">
                <Lock className="h-3 w-3" /> Sealed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-mist">
                <Lock className="h-3 w-3" /> Locked
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
          <p className="text-[8.5px] uppercase tracking-[0.15em] text-mist/45">Unlock condition</p>
          <p className="mt-1.5 text-[12px] leading-relaxed text-ice">
            {secretLocked
              ? "Classified. The System will reveal this condition only when the record is acquired."
              : achievementConditionText(state.def, state.unlocked)}
          </p>
        </div>

        {!secretLocked ? (
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
            <div className="flex items-center justify-between">
              <p className="text-[8.5px] uppercase tracking-[0.15em] text-mist/45">
                {state.unlocked ? "Completion" : "Live progress"}
              </p>
              <span className="font-display text-[10px] font-semibold" style={{ color: meta.color }}>
                {Math.floor(state.percent)}%
              </span>
            </div>
            <ProgressBar
              value={state.percent}
              color={meta.color}
              height="sm"
              className="mt-2"
              label={`${state.def.name} progress`}
            />
            <div className="mt-3 space-y-2">
              {state.lines.map((line) => (
                <div key={line.label}>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-mist/65">{line.label}</span>
                    <span className="font-display font-medium text-ice">
                      {formatNumber(line.value)}{" "}
                      <span className="text-mist/40">/ {formatNumber(line.target)}</span>
                    </span>
                  </div>
                  <ProgressBar
                    value={line.target > 0 ? Math.min(100, (line.value / line.target) * 100) : 100}
                    color={line.met ? "#22C55E" : meta.color}
                    height="xs"
                    showShimmer={false}
                    className="mt-1"
                    label={line.label}
                  />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-purple-400/15 bg-purple-500/[0.04] px-3.5 py-3">
            <p className="text-[11px] leading-relaxed text-purple-100/50">
              This is a hidden System record. Its existence is visible, but its condition is not.
              Keep training, Hunter.
            </p>
          </div>
        )}

        <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.12em] text-mist/35">
          <span>Category · {category?.label}</span>
          <span>Record ID · {state.def.id}</span>
        </div>
      </div>
    </Modal>
  );
}
