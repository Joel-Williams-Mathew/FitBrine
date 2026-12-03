import { useId } from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  compact?: boolean;
  markOnly?: boolean;
}

export function Logo({ className, compact = false, markOnly = false }: LogoProps) {
  const id = useId().replace(/:/g, "");
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="relative shrink-0">
        <div className="absolute inset-0 rounded-full bg-cyan/25 blur-xl" />
        <svg
          viewBox="0 0 48 48"
          className={cn("relative drop-shadow-[0_0_14px_rgba(56,189,248,0.32)]", compact ? "h-8 w-8" : "h-10 w-10")}
          aria-hidden
        >
          <defs>
            <linearGradient id={`logo-${id}`} x1="6" y1="4" x2="44" y2="45" gradientUnits="userSpaceOnUse">
              <stop stopColor="#67D8FF" />
              <stop offset="0.55" stopColor="#38BDF8" />
              <stop offset="1" stopColor="#7C3AED" />
            </linearGradient>
            <linearGradient id={`logo-fill-${id}`} x1="24" y1="10" x2="24" y2="40" gradientUnits="userSpaceOnUse">
              <stop stopColor="#38BDF8" stopOpacity="0.3" />
              <stop offset="1" stopColor="#7C3AED" stopOpacity="0.08" />
            </linearGradient>
          </defs>
          <path
            d="M24 3.5 42 13v20L24 44.5 6 33V13L24 3.5Z"
            stroke={`url(#logo-${id})`}
            strokeWidth="1.6"
            fill="url(#logo-fill-${id})"
          />
          <path
            d="M24 9.5 36.5 16v13L24 37.5 11.5 29V16L24 9.5Z"
            stroke={`url(#logo-${id})`}
            strokeOpacity="0.55"
            strokeWidth="1"
            fill="none"
          />
          <path
            d="M24 14.5 31 19l-2.2 8.5L24 33l-4.8-5.5L17 19l7-4.5Z"
            stroke={`url(#logo-${id})`}
            strokeWidth="1.3"
            fill="url(#logo-fill-${id})"
          />
          <path d="M24 18v10M19.5 22.5h9" stroke="#E5E7EB" strokeOpacity="0.9" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M8 24h2.5M37.5 24H40M24 7v2.5M24 38.5V41" stroke={`url(#logo-${id})`} strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </div>
      {!markOnly ? (
        <div className="min-w-0">
          <p className={cn("font-display font-bold uppercase leading-none tracking-[0.16em] text-ice", compact ? "text-[15px]" : "text-[18px]")}>
            Fit<span className="text-cyan">brine</span>
          </p>
          {!compact ? (
            <p className="mt-1.5 text-[8px] font-medium uppercase tracking-[0.36em] text-mist/70">
              Awaken · Train · Ascend
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
