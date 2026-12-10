import { Link, useLocation } from "react-router-dom";
import { Sparkles } from "lucide-react";

/**
 * Mobile entry point for the System Assistant. The bottom bar is already full,
 * so the assistant gets a floating control that sits above it.
 */
export function AssistantFab() {
  const { pathname } = useLocation();
  if (pathname.startsWith("/coach")) return null;

  return (
    <Link
      to="/coach"
      aria-label="Open System Assistant"
      className="focus-ring fixed bottom-24 right-4 z-40 grid h-12 w-12 place-items-center rounded-full border border-cyan/35 bg-[#0a1420]/95 text-cyan shadow-[0_0_24px_rgba(56,189,248,0.35)] backdrop-blur-xl transition hover:border-cyan/60 hover:bg-[#0c1a29] active:scale-95 lg:hidden"
    >
      <span className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-cyan/15 [animation-duration:2.6s]" />
      <Sparkles className="relative h-5 w-5" />
    </Link>
  );
}
