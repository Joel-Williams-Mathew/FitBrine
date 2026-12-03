import { useId } from "react";
import { cn } from "@/lib/utils";

interface RuneCircleProps {
  color?: string;
  className?: string;
  spinning?: boolean;
}

export function RuneCircle({ color = "#38BDF8", className, spinning = true }: RuneCircleProps) {
  const id = useId().replace(/:/g, "");
  const ticks = Array.from({ length: 72 });
  return (
    <svg
      viewBox="0 0 200 200"
      className={cn("pointer-events-none select-none", className)}
      aria-hidden
    >
      <defs>
        <radialGradient id={`rune-glow-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={color} stopOpacity="0.18" />
          <stop offset="65%" stopColor={color} stopOpacity="0.03" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="96" fill={`url(#rune-glow-${id})`} />
      <g className={spinning ? "origin-center motion-safe:animate-spin-slow" : undefined}>
        <circle cx="100" cy="100" r="89" fill="none" stroke={color} strokeOpacity="0.2" strokeWidth="0.6" strokeDasharray="1 7" />
        {ticks.map((_, index) => {
          const angle = (index / ticks.length) * Math.PI * 2;
          const inner = index % 6 === 0 ? 78 : 82;
          const outer = 86;
          const x1 = 100 + Math.cos(angle) * inner;
          const y1 = 100 + Math.sin(angle) * inner;
          const x2 = 100 + Math.cos(angle) * outer;
          const y2 = 100 + Math.sin(angle) * outer;
          return (
            <line
              key={index}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={color}
              strokeOpacity={index % 6 === 0 ? 0.42 : 0.2}
              strokeWidth={index % 6 === 0 ? 0.9 : 0.5}
            />
          );
        })}
      </g>
      <circle cx="100" cy="100" r="74" fill="none" stroke={color} strokeOpacity="0.16" strokeWidth="0.7" />
      <circle cx="100" cy="100" r="66" fill="none" stroke={color} strokeOpacity="0.28" strokeWidth="0.8" strokeDasharray="22 9 4 9" />
      <g opacity="0.5">
        <path d="M100 26v12M100 162v12M26 100h12M162 100h12" stroke={color} strokeWidth="0.9" strokeLinecap="round" />
        <circle cx="100" cy="22" r="1.8" fill={color} />
        <circle cx="100" cy="178" r="1.8" fill={color} />
        <circle cx="22" cy="100" r="1.8" fill={color} />
        <circle cx="178" cy="100" r="1.8" fill={color} />
      </g>
      <circle cx="100" cy="100" r="44" fill="none" stroke={color} strokeOpacity="0.12" strokeWidth="0.6" />
    </svg>
  );
}
