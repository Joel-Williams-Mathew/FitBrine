import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck, Sparkles, Trophy, Zap } from "lucide-react";
import { MAIN_RANK_ORDER, MAIN_RANKS, RANK_STAGES } from "@/domain/ranks";
import { formatNumber } from "@/lib/utils";
import { Logo } from "@/components/brand/Logo";
import { RuneCircle } from "@/components/brand/RuneCircle";

interface AuthLayoutProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  accent?: string;
}

const FEATURES = [
  { icon: ShieldCheck, label: "Authoritative rank engine" },
  { icon: Trophy, label: "Permanent achievement archive" },
  { icon: Zap, label: "Live streak & volume analytics" },
];

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
  footer,
  accent = "#38BDF8",
}: AuthLayoutProps) {
  return (
    <div className="relative min-h-screen lg:grid lg:grid-cols-[1.02fr_1fr]">
      <section className="relative hidden overflow-hidden border-r border-white/[0.06] bg-[#070B13] lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-80"
          style={{
            background:
              "radial-gradient(80% 60% at 10% 0%, rgba(56,189,248,0.12), transparent 65%), radial-gradient(70% 60% at 95% 100%, rgba(124,58,237,0.16), transparent 70%)",
          }}
        />
        <div className="pointer-events-none absolute -left-40 top-1/4 h-[34rem] w-[34rem] opacity-25">
          <RuneCircle color="#38BDF8" className="h-full w-full" />
        </div>
        <div className="pointer-events-none absolute -right-32 bottom-0 h-[26rem] w-[26rem] opacity-20">
          <RuneCircle color="#7C3AED" className="h-full w-full" />
        </div>

        <div className="relative">
          <Link to="/" className="focus-ring inline-flex rounded-lg" aria-label="FITBRINE home">
            <Logo />
          </Link>
          <div className="mt-8 flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.28em] text-emerald-400/80">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </span>
            System Online · Registration Channel
          </div>
        </div>

        <div className="relative my-8 max-w-md">
          <p className="font-display text-[9px] font-semibold uppercase tracking-[0.32em] text-cyan">
            Hunter Protocol
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-ice xl:text-[2.35rem]">
            The System does not
            <br />
            reward intention.
          </h2>
          <p className="mt-3 text-[12.5px] leading-relaxed text-mist/75">
            It measures what you record, recalculates what you achieve, and seals every milestone in
            a permanent Hunter archive. Awaken, train, ascend.
          </p>

          <div className="mt-7 space-y-1.5">
            {MAIN_RANK_ORDER.map((key) => {
              const meta = MAIN_RANKS[key];
              const stages = RANK_STAGES.filter((stage) => stage.mainRank === key);
              const first = stages[0];
              const last = stages[stages.length - 1];
              return (
                <div
                  key={key}
                  className="flex items-center gap-3 rounded-lg border px-3 py-2"
                  style={{
                    borderColor: `${meta.color}1f`,
                    background: `linear-gradient(90deg, ${meta.color}0a, transparent 75%)`,
                  }}
                >
                  <span
                    className="w-5 shrink-0 font-display text-sm font-bold"
                    style={{ color: meta.color, textShadow: `0 0 18px ${meta.color}55` }}
                  >
                    {key}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[9px] font-semibold uppercase tracking-[0.13em] text-ice/85">
                      {meta.division}
                    </span>
                    <span className="mt-0.5 block truncate text-[8.5px] uppercase tracking-[0.08em] text-mist/40">
                      {first?.subrank} → {last?.subrank}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-display text-[10px] font-semibold text-mist/70">
                      {formatNumber(last?.pushups ?? 0)}
                    </span>
                    <span className="block text-[7px] uppercase tracking-[0.12em] text-mist/35">
                      pushups
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative space-y-2.5">
          {FEATURES.map((feature) => (
            <div key={feature.label} className="flex items-center gap-2.5 text-[10px] uppercase tracking-[0.12em] text-mist/55">
              <feature.icon className="h-3.5 w-3.5 text-cyan/70" />
              {feature.label}
            </div>
          ))}
          <p className="pt-3 text-[9px] uppercase tracking-[0.16em] text-mist/30">
            FitBrine v1.0 · Awaken · Train · Ascend
          </p>
        </div>
      </section>

      <section className="relative flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8 lg:justify-end">
          <Link to="/" className="focus-ring rounded-lg lg:hidden" aria-label="FITBRINE home">
            <Logo compact />
          </Link>
          <Link
            to="/"
            className="focus-ring inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-[10px] uppercase tracking-[0.12em] text-mist/55 transition hover:text-ice"
          >
            <ArrowLeft className="h-3 w-3" /> Return to surface
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-md animate-fade-up">
            <p className="eyebrow flex items-center gap-2" style={{ color: accent }}>
              <Sparkles className="h-3 w-3" />
              {eyebrow}
            </p>
            <h1 className="mt-2 font-display text-[25px] font-semibold tracking-tight text-ice sm:text-[29px]">
              {title}
            </h1>
            <p className="mt-2 text-[12.5px] leading-relaxed text-mist">{description}</p>
            <div className="mt-7">{children}</div>
            {footer ? <div className="mt-6">{footer}</div> : null}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/[0.05] px-5 py-4 text-[8.5px] uppercase tracking-[0.14em] text-mist/30 sm:px-8">
          <span>Encrypted Hunter channel</span>
          <span>FitBrine · Hunter System</span>
        </div>
      </section>
    </div>
  );
}
