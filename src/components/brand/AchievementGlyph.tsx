import { useId } from "react";
import {
  Activity,
  Anchor,
  ArrowUp,
  Bolt,
  Calendar,
  CalendarCheck,
  Crown,
  Dumbbell,
  Eye,
  Flame,
  Footprints,
  Gem,
  Hand,
  Infinity as InfinityIcon,
  Layers,
  Medal,
  Mountain,
  Shield,
  Sparkles,
  Star,
  Swords,
  TrendingUp,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { AchievementRarity } from "@/domain/achievements";
import { RARITIES } from "@/domain/achievements";
import { cn, withAlpha } from "@/lib/utils";

export const ACHIEVEMENT_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  footprints: Footprints,
  flame: Flame,
  shield: Shield,
  swords: Swords,
  gem: Gem,
  zap: Zap,
  "arrow-up": ArrowUp,
  "trending-up": TrendingUp,
  anchor: Anchor,
  mountain: Mountain,
  hand: Hand,
  "calendar-check": CalendarCheck,
  medal: Medal,
  infinity: InfinityIcon,
  calendar: Calendar,
  dumbbell: Dumbbell,
  activity: Activity,
  star: Star,
  crown: Crown,
  trophy: Trophy,
  layers: Layers,
  bolt: Bolt,
  eye: Eye,
};

interface AchievementGlyphProps {
  icon: string;
  rarity: AchievementRarity;
  size?: number;
  locked?: boolean;
  className?: string;
}

export function AchievementGlyph({
  icon,
  rarity,
  size = 64,
  locked = false,
  className,
}: AchievementGlyphProps) {
  const id = useId().replace(/:/g, "");
  const meta = RARITIES[rarity];
  const color = locked ? "#5B6679" : meta.color;
  const Icon = ACHIEVEMENT_ICONS[icon] ?? Trophy;
  const glow = locked ? 0 : rarity === "secret" ? 22 : 12;
  const isSecret = rarity === "secret";

  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{ width: size, height: size }}
    >
      {!locked ? (
        <div
          className={cn(
            "absolute inset-1 rounded-full blur-xl",
            isSecret ? "animate-pulse-soft" : "opacity-40",
          )}
          style={{ background: color }}
        />
      ) : null}
      <svg
        viewBox="0 0 96 96"
        width={size}
        height={size}
        className="relative"
        aria-hidden
        style={{
          filter: locked ? "grayscale(1)" : `drop-shadow(0 0 ${glow}px ${withAlpha(color, 0.4)})`,
        }}
      >
        <defs>
          <linearGradient id={`badge-${id}`} x1="48" y1="8" x2="48" y2="88" gradientUnits="userSpaceOnUse">
            <stop stopColor={color} stopOpacity={locked ? 0.08 : 0.4} />
            <stop offset="0.6" stopColor={color} stopOpacity={locked ? 0.04 : 0.12} />
            <stop offset="1" stopColor="#080B12" stopOpacity="0.6" />
          </linearGradient>
          <linearGradient id={`badge-line-${id}`} x1="48" y1="4" x2="48" y2="92" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F8FAFC" stopOpacity={locked ? 0.25 : 0.85} />
            <stop offset="0.4" stopColor={color} />
            <stop offset="1" stopColor={color} stopOpacity="0.4" />
          </linearGradient>
        </defs>

        {isSecret && !locked ? (
          <circle className="origin-center animate-spin-slow" cx="48" cy="48" r="42" fill="none" stroke={color} strokeWidth="0.7" strokeDasharray="2 10" strokeOpacity="0.8" />
        ) : null}

        {/* Wing ornaments */}
        <g fill={withAlpha(color, locked ? 0.04 : 0.1)} stroke={color} strokeOpacity={locked ? 0.25 : 0.6} strokeWidth="0.8">
          <path d="M38 29C29 22 20 19 8 19c6 6 6 11 1 15 9 2 18 0 26-4Z" />
          <path d="M58 29c9-7 18-10 30-10-6 6-6 11-1 15-9 2-18 0-26-4Z" />
        </g>

        {/* Badge shield */}
        <path
          d="M48 8 84 22v27c0 20-16 33-36 41-20-8-36-21-36-41V22L48 8Z"
          fill={`url(#badge-${id})`}
          stroke={`url(#badge-line-${id})`}
          strokeWidth="1.6"
        />
        <path
          d="M48 16 76 27v21c0 15-12 25-28 32-16-7-28-17-28-32V27L48 16Z"
          fill="none"
          stroke={color}
          strokeOpacity={locked ? 0.2 : 0.42}
          strokeWidth="0.7"
        />
        <path d="M48 4l3.2 4.2L48 12.5l-3.2-4.3L48 4Z" fill={color} fillOpacity={locked ? 0.25 : 0.75} />
        <circle cx="48" cy="48" r="27" fill="none" stroke={color} strokeOpacity={locked ? 0.12 : 0.25} strokeWidth="0.6" strokeDasharray="1 4" />
      </svg>
      <div className="absolute inset-0 grid place-items-center pb-[3px]">
        <Icon
          className={cn("h-[31%] w-[31%]", locked ? "text-slate-500" : "")}
          strokeWidth={1.7}
          style={{ color: locked ? undefined : color }}
        />
      </div>
    </div>
  );
}
