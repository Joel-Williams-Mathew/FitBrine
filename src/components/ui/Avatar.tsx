import { useState } from "react";
import { cn, initials } from "@/lib/utils";

interface AvatarProps {
  username: string;
  src?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  color?: string;
  className?: string;
  ring?: boolean;
}

const SIZES = {
  sm: "h-8 w-8 text-[10px]",
  md: "h-10 w-10 text-xs",
  lg: "h-14 w-14 text-base",
  xl: "h-20 w-20 text-xl sm:h-24 sm:w-24 sm:text-2xl",
};

export function Avatar({
  username,
  src,
  size = "md",
  color = "#38BDF8",
  className,
  ring = true,
}: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-xl bg-[#0A101C]",
        SIZES[size],
        className,
      )}
      style={
        ring
          ? {
              boxShadow: `inset 0 0 0 1px ${color}55, 0 0 26px -12px ${color}`,
            }
          : undefined
      }
    >
      {showImage ? (
        <img
          src={src ?? undefined}
          alt={`${username}'s avatar`}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div
          className="grid h-full w-full place-items-center font-display font-semibold tracking-wider"
          style={{
            background: `radial-gradient(circle at 30% 20%, ${color}33, #0a101c 70%)`,
            color: color,
          }}
        >
          {initials(username)}
        </div>
      )}
      <div
        className="pointer-events-none absolute inset-0 rounded-xl"
        style={{
          background: "linear-gradient(135deg, rgba(255,255,255,0.09), transparent 45%)",
        }}
      />
    </div>
  );
}
