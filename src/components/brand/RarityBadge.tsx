import { RARITIES, type AchievementRarity } from "@/domain/achievements";
import { cn } from "@/lib/utils";

interface RarityBadgeProps {
  rarity: AchievementRarity;
  className?: string;
  showLabel?: boolean;
  locked?: boolean;
}

export function RarityBadge({ rarity, className, showLabel = true, locked = false }: RarityBadgeProps) {
  const meta = RARITIES[rarity];
  const color = locked ? "#5B6679" : meta.color;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em]",
        className,
      )}
      style={{
        borderColor: `${color}44`,
        color,
        background: `${color}12`,
      }}
    >
      <span
        className="h-1 w-1 rounded-full"
        style={{ background: color, boxShadow: `0 0 6px ${color}` }}
      />
      {showLabel ? meta.label : null}
    </span>
  );
}
