import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  color?: string;
  className?: string;
  height?: "xs" | "sm" | "md" | "lg";
  showShimmer?: boolean;
  label?: string;
}

const HEIGHT: Record<NonNullable<ProgressBarProps["height"]>, string> = {
  xs: "h-1",
  sm: "h-1.5",
  md: "h-2",
  lg: "h-2.5",
};

export function ProgressBar({
  value,
  color = "#38BDF8",
  className,
  height = "md",
  showShimmer = true,
  label = "Progress",
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-label={label}
      className={cn("relative w-full overflow-hidden rounded-full bg-white/[0.06]", HEIGHT[height], className)}
    >
      <div
        className="relative h-full rounded-full transition-[width] duration-700 ease-out"
        style={{
          width: `${clamped}%`,
          background: `linear-gradient(90deg, color-mix(in srgb, ${color} 55%, #0b1120), ${color})`,
          boxShadow: `0 0 18px -2px color-mix(in srgb, ${color} 60%, transparent)`,
        }}
      >
        {showShimmer && clamped > 0 ? (
          <div className="absolute inset-0 overflow-hidden rounded-full">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent bg-[length:200%_100%] motion-safe:animate-shimmer" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
