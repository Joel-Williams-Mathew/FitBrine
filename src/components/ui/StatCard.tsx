import type { ComponentType, ReactNode } from "react";
import { cn, formatNumber } from "@/lib/utils";

type IconComponent = ComponentType<{ className?: string; strokeWidth?: number }>;

interface StatCardProps {
  label: string;
  value: number | string;
  icon: IconComponent;
  accent?: string;
  suffix?: string;
  footer?: ReactNode;
  hint?: string;
  className?: string;
  emphasis?: boolean;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  accent = "#38BDF8",
  suffix,
  footer,
  hint,
  className,
  emphasis = false,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "panel panel-hover group relative overflow-hidden p-4 sm:p-[18px]",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full opacity-[0.16] blur-2xl transition-opacity duration-300 group-hover:opacity-[0.26]"
        style={{ background: accent }}
      />
      <div className="panel-inner">
        <div className="flex items-start justify-between gap-2">
          <p className="muted-label leading-tight">{label}</p>
          <span
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border"
            style={{
              borderColor: `${accent}30`,
              background: `${accent}10`,
              color: accent,
            }}
          >
            <Icon className="h-4 w-4" strokeWidth={1.8} />
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span
            className={cn(
              "display-number leading-none",
              emphasis ? "text-[30px] sm:text-[34px]" : "text-[24px] sm:text-[27px]",
            )}
            style={emphasis ? { color: accent } : undefined}
          >
            {typeof value === "number" ? formatNumber(value) : value}
          </span>
          {suffix ? <span className="text-[10px] uppercase tracking-wider text-mist">{suffix}</span> : null}
        </div>
        {footer ? <div className="mt-2.5 text-[11px] text-mist/75">{footer}</div> : null}
        {!footer && hint ? <p className="mt-2.5 text-[11px] text-mist/65">{hint}</p> : null}
      </div>
    </div>
  );
}
