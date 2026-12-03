import { useId } from "react";
import type { RankStage } from "@/domain/ranks";
import { cn, withAlpha } from "@/lib/utils";

interface RankCrestProps {
  stage: RankStage;
  size?: number;
  className?: string;
  muted?: boolean;
}

export function RankCrest({ stage, size = 96, className, muted = false }: RankCrestProps) {
  const id = useId().replace(/:/g, "");
  const color = muted ? "#64748B" : stage.color;
  const glow = muted ? 0 : 12 + stage.glow * 22;
  const chevrons = Math.min(3, stage.subdivision);

  return (
    <svg
      viewBox="0 0 128 128"
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      aria-hidden
      style={{ filter: muted ? "grayscale(1)" : `drop-shadow(0 0 ${glow}px ${withAlpha(stage.color, 0.38)})` }}
    >
      <defs>
        <linearGradient id={`crest-${id}`} x1="30" y1="16" x2="98" y2="112" gradientUnits="userSpaceOnUse">
          <stop stopColor={color} stopOpacity="0.42" />
          <stop offset="0.55" stopColor={color} stopOpacity="0.12" />
          <stop offset="1" stopColor="#080B12" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id={`crest-line-${id}`} x1="64" y1="12" x2="64" y2="120" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F8FAFC" stopOpacity="0.9" />
          <stop offset="0.35" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0.4" />
        </linearGradient>
      </defs>

      {/* Aura */}
      <circle cx="64" cy="64" r="58" fill={withAlpha(color, 0.07)} />
      <circle cx="64" cy="64" r="50" fill="none" stroke={withAlpha(color, 0.16)} strokeWidth="0.7" strokeDasharray="1 5" />

      {/* Wings */}
      <g stroke={`url(#crest-line-${id})`} strokeWidth="1.1" fill={withAlpha(color, 0.07)} strokeLinejoin="round">
        <path d="M54 40C42 30 28 24 10 22c8 8 9 15 3 21 11 3 23 1 33-4 3 7 3 12 0 17 9-3 14-10 16-18Z" />
        <path d="M74 40c12-10 26-16 44-18-8 8-9 15-3 21-11 3-23 1-33-4-3 7-3 12 0 17-9-3-14-10-16-18Z" />
        <path d="M34 48c-6-2-12-3-19-3M87 48c6-2 12-3 19-3" strokeOpacity="0.45" />
      </g>

      {/* Outer shield */}
      <path
        d="M64 16 107 33v36c0 23-18 38-43 49-25-11-43-26-43-49V33L64 16Z"
        fill={`url(#crest-${id})`}
        stroke={`url(#crest-line-${id})`}
        strokeWidth="1.5"
      />
      {/* Inner shield */}
      <path
        d="M64 26 98 39v29c0 17-14 29-34 39-20-10-34-22-34-39V39L64 26Z"
        fill="none"
        stroke={withAlpha(color, 0.55)}
        strokeWidth="0.8"
      />

      {/* Top ornament */}
      <path d="M64 12l4 5-4 5-4-5 4-5Z" fill={color} fillOpacity="0.8" />
      <path d="M57 20h14" stroke={color} strokeOpacity="0.45" strokeWidth="0.8" />

      {/* Rank glyph */}
      {stage.subdivision < 4 ? (
        <g fill="none" stroke={`url(#crest-line-${id})`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          {Array.from({ length: chevrons }).map((_, index) => {
            const y = 82 - index * 12;
            return <path key={index} d={`M52 ${y - 6} 64 ${y + 2} 76 ${y - 6}`} />;
          })}
        </g>
      ) : (
        <g>
          <path
            d="M47 79l-2-20 11 8 8-14 8 14 11-8-2 20H47Z"
            fill={withAlpha(color, 0.2)}
            stroke={`url(#crest-line-${id})`}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="64" cy="73" r="3.4" fill={color} />
          <path d="M47 82h34" stroke={color} strokeOpacity="0.5" strokeWidth="1.2" />
        </g>
      )}

      {/* Base ornament */}
      <path d="M64 112l3.5 4.5L64 121l-3.5-4.5L64 112Z" fill={color} fillOpacity="0.5" />
      <circle cx="64" cy="64" r="41" fill="none" stroke={withAlpha(color, 0.12)} strokeWidth="0.6" />
    </svg>
  );
}
