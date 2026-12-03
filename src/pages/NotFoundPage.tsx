import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Compass, LayoutDashboard, Radar } from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { Logo } from "@/components/brand/Logo";
import { RuneCircle } from "@/components/brand/RuneCircle";
import { Button } from "@/components/ui/Button";

export function NotFoundPage() {
  const { session } = useHunter();
  const navigate = useNavigate();
  const destination = session ? "/dashboard" : "/";

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-4 py-16 sm:px-6">
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(55% 55% at 50% 42%, rgba(124,58,237,0.16), transparent 72%)",
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-xl text-center"
      >
        <div className="flex justify-center">
          <Logo />
        </div>

        <div className="relative mx-auto mt-10 h-52 w-52 sm:h-60 sm:w-60">
          <RuneCircle color="#7C3AED" className="absolute inset-0 h-full w-full opacity-80" />
          <div className="absolute inset-0 grid place-items-center">
            <div className="relative">
              <p
                className="font-display text-[64px] font-bold leading-none tracking-[0.05em] text-ice sm:text-[76px]"
                style={{ textShadow: "0 0 60px rgba(124,58,237,0.55)" }}
              >
                404
              </p>
              <p className="mt-2 font-display text-[9px] font-semibold uppercase tracking-[0.34em] text-violet-300">
                Signal Lost
              </p>
            </div>
          </div>
          <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 translate-y-[86px] rounded-full bg-violet shadow-[0_0_14px_4px_rgba(124,58,237,0.55)]" />
        </div>

        <p className="eyebrow mt-8 text-violet-300">ERROR 404 · SECTOR NOT FOUND</p>
        <h1 className="mt-3 font-display text-2xl font-bold uppercase tracking-[0.06em] text-ice sm:text-3xl">
          This Gate Does Not Exist
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-mist">
          The System searched every recorded coordinate and found no dungeon at this address. The
          route may have collapsed, or the archive entry was never registered.
        </p>

        <div className="mx-auto mt-7 max-w-sm rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
          <div className="flex items-center justify-between gap-3 text-left">
            <div className="flex items-center gap-2.5">
              <Radar className="h-4 w-4 text-cyan" strokeWidth={1.8} />
              <span className="text-[10px] uppercase tracking-[0.2em] text-mist">
                Coordinate scan
              </span>
            </div>
            <span className="font-display text-[9px] uppercase tracking-[0.22em] text-red-300/90">
              No Signal
            </span>
          </div>
          <div className="mt-3 h-px w-full bg-white/[0.06]" />
          <p className="mt-3 text-left text-[11px] leading-relaxed text-mist/70">
            Requested path:{" "}
            <span className="font-mono text-[11px] text-ice/80">{window.location.pathname}</span>
          </p>
        </div>

        <div className="mt-8 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row">
          <Button size="lg" onClick={() => navigate(destination)}>
            <LayoutDashboard className="h-4 w-4" />
            {session ? "Return to Dashboard" : "Return to Gate"}
          </Button>
          <Button variant="secondary" size="lg" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" /> Previous Sector
          </Button>
        </div>

        <p className="mt-8 inline-flex items-center gap-1.5 font-display text-[9px] uppercase tracking-[0.24em] text-mist/45">
          <Compass className="h-3 w-3" /> Awaken · Train · Ascend
        </p>
      </motion.div>
    </div>
  );
}
