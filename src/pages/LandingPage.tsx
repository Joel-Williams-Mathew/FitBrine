import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Check,
  ChevronRight,
  Dumbbell,
  Flame,
  Gauge,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  UserPlus,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { isLocalMode } from "@/data";
import { useSystemStats } from "@/hooks/useSystemStats";
import {
  MAIN_RANK_ORDER,
  MAIN_RANKS,
  RANK_STAGES,
  UNMEASURABLE,
  getRankStage,
} from "@/domain/ranks";
import {
  ACHIEVEMENTS,
  RARITIES,
  getAchievement,
  type AchievementDef,
} from "@/domain/achievements";
import { formatNumber } from "@/lib/utils";
import { Logo } from "@/components/brand/Logo";
import { RankCrest } from "@/components/brand/RankCrest";
import { RuneCircle } from "@/components/brand/RuneCircle";
import { AchievementGlyph } from "@/components/brand/AchievementGlyph";
import { RarityBadge } from "@/components/brand/RarityBadge";

const FEATURES: Array<{ icon: LucideIcon; title: string; description: string; accent: string }> = [
  {
    icon: Gauge,
    title: "Authoritative Rank Engine",
    description:
      "Twenty-four stages, gated by pushups, pullups and unique gym days at the same time. Over-performing one metric never skips a threshold.",
    accent: "#38BDF8",
  },
  {
    icon: Trophy,
    title: "Permanent Records",
    description:
      "Thirty-two achievements across seven rarities. Once acquired, a record is never removed — even if a workout is later corrected.",
    accent: "#EAB308",
  },
  {
    icon: BarChart3,
    title: "Combat Analytics",
    description:
      "Daily volume curves, a six-month heatmap, monthly breakdowns and streak intelligence, all derived from your own training log.",
    accent: "#A78BFA",
  },
  {
    icon: ShieldCheck,
    title: "Trust-Based Logging",
    description:
      "A manual system that records what you report. No fake sensors, no shortcuts. The honesty is the point.",
    accent: "#22C55E",
  },
];

const FEATURED_IDS = ["limit-breaker", "monarchs-path", "perfect-week", "hidden-potential"];
const FEATURED_ACHIEVEMENTS = FEATURED_IDS.map((id) => getAchievement(id)).filter(
  (definition): definition is AchievementDef => Boolean(definition),
);

const STEPS = [
  {
    number: "01",
    title: "Awaken",
    description:
      "Create a Hunter identity. The System establishes your baseline at E-Rank Recruit and opens the archive.",
    icon: UserPlus,
  },
  {
    number: "02",
    title: "Train & Log",
    description:
      "Record pushups, pullups and qualifying gym days. Every entry recalculates lifetime totals, streaks and eligibility.",
    icon: Dumbbell,
  },
  {
    number: "03",
    title: "Ascend",
    description:
      "Satisfy all three requirements at once to cross a stage. Promotions are written to your permanent rank record.",
    icon: TrendingUp,
  },
];

const HERO_CREST = getRankStage(20);
const HERO_STAGE_COUNT = RANK_STAGES.length;
const VISIBLE_RECORDS = ACHIEVEMENTS.filter((definition) => !definition.secret).length;

export function LandingPage() {
  const { session } = useHunter();
  const { hunters, loading: censusLoading, unavailable: censusUnavailable } = useSystemStats();
  const primaryHref = session ? "/dashboard" : "/register";
  const primaryLabel = session ? "Return to Dashboard" : "Begin Assessment";
  const censusLabel =
    hunters === 1
      ? isLocalMode
        ? "local Hunter"
        : "Hunter registered"
      : isLocalMode
        ? "local Hunters"
        : "Hunters registered";

  return (
    <div className="relative overflow-hidden">
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#070A11]/75 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="focus-ring rounded-lg" aria-label="FITBRINE home">
            <Logo compact />
          </Link>
          <nav className="ml-6 hidden items-center gap-6 lg:flex" aria-label="Landing navigation">
            <a
              href="#ladder"
              className="text-[10px] font-medium uppercase tracking-[0.16em] text-mist/65 transition hover:text-ice"
            >
              The Ladder
            </a>
            <a
              href="#discipline"
              className="text-[10px] font-medium uppercase tracking-[0.16em] text-mist/65 transition hover:text-ice"
            >
              Discipline
            </a>
            <a
              href="#archive"
              className="text-[10px] font-medium uppercase tracking-[0.16em] text-mist/65 transition hover:text-ice"
            >
              Archive
            </a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {session ? (
              <Link
                to="/dashboard"
                className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan to-[#2F9FE0] px-3.5 text-[11px] font-semibold text-[#041019] transition hover:from-[#5CCBFB] hover:to-cyan"
              >
                Dashboard <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="focus-ring hidden h-9 items-center rounded-lg px-3 text-[11px] font-medium text-mist transition hover:bg-white/5 hover:text-ice sm:inline-flex"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan to-[#2F9FE0] px-3.5 text-[11px] font-semibold text-[#041019] transition hover:from-[#5CCBFB] hover:to-cyan"
                >
                  Enter System <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative mx-auto w-full max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pb-24 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1.04fr_0.96fr]">
          <div className="relative z-10">
            <div className="flex flex-wrap items-center gap-2">
              <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.055] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </span>
                Hunter System · Online
              </p>
              <p
                className="inline-flex items-center gap-2 rounded-full border border-cyan/15 bg-cyan/[0.04] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-mist/65"
                title={
                  isLocalMode
                    ? "Accounts saved in this browser. Connect Supabase for the global census."
                    : "Total registered Hunter accounts across the System."
                }
                aria-live="polite"
                aria-busy={censusLoading}
              >
                <Users className="h-3 w-3 text-cyan/70" />
                {censusLoading ? (
                  <span className="h-2 w-9 animate-pulse rounded-full bg-white/10" aria-hidden="true" />
                ) : censusUnavailable || hunters === null ? (
                  <span className="text-mist/40">Census unavailable</span>
                ) : hunters === 0 ? (
                  <span className="text-mist/60">Be the first Hunter</span>
                ) : (
                  <>
                    <span className="font-display text-[11px] tracking-[0.08em] text-cyan">
                      {formatNumber(hunters)}
                    </span>
                    {censusLabel}
                  </>
                )}
              </p>
            </div>

            <h1 className="mt-6 font-display text-[52px] font-bold uppercase leading-[0.9] tracking-[-0.01em] text-ice sm:text-[68px] lg:text-[80px]">
              <span className="block animate-fade-up">Awaken.</span>
              <span className="block animate-fade-up text-cyan text-glow-cyan delay-75">Train.</span>
              <span className="block animate-fade-up text-gold text-glow-gold delay-150">Ascend.</span>
            </h1>

            <p className="mt-6 max-w-xl text-[13.5px] leading-relaxed text-mist sm:text-sm">
              A Hunter System for real training. Turn pushups, pullups and gym days into a living
              rank, permanent achievements and an honest record of your ascent. No shortcuts, no
              purchased ranks — only what you log.
            </p>

            <div className="mt-8 flex flex-col gap-2.5 sm:flex-row">
              <Link to={primaryHref}>
                <span className="focus-ring inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-cyan to-[#2F9FE0] px-6 text-sm font-semibold text-[#041019] shadow-[0_18px_50px_-20px_rgba(56,189,248,0.9)] transition hover:from-[#5CCBFB] hover:to-cyan sm:w-auto">
                  <Sparkles className="h-4 w-4" /> {primaryLabel}
                </span>
              </Link>
              {!session ? (
                <Link to="/login">
                  <span className="focus-ring inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-6 text-sm font-medium text-ice transition hover:border-white/20 hover:bg-white/[0.07] sm:w-auto">
                    I already have a record <ChevronRight className="h-4 w-4" />
                  </span>
                </Link>
              ) : null}
            </div>

            <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
              <HeroStat value="24" label="Rank stages" />
              <HeroStat value="6" label="Divisions" />
              <HeroStat value="32" label="Achievements" />
              <HeroStat value="7" label="Rarities" />
            </div>

            <p className="mt-6 flex items-center gap-2 text-[9px] uppercase tracking-[0.14em] text-mist/40">
              <ShieldAlert className="h-3 w-3" /> Manual logging · self-reported · rank is earned
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="pointer-events-none absolute -inset-10 opacity-30">
              <RuneCircle color={HERO_CREST.color} className="h-full w-full" />
            </div>

            <div
              className="panel relative overflow-hidden p-6 sm:p-8"
              style={{
                borderColor: `${HERO_CREST.color}38`,
                boxShadow: `0 50px 120px -60px ${HERO_CREST.color}, inset 0 1px 0 rgba(255,255,255,0.05)`,
              }}
            >
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(80% 65% at 50% 0%, ${HERO_CREST.color}18, transparent 70%)`,
                }}
              />
              <span className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l border-t" style={{ borderColor: `${HERO_CREST.color}55` }} />
              <span className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r border-t" style={{ borderColor: `${HERO_CREST.color}55` }} />
              <span className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b border-l" style={{ borderColor: `${HERO_CREST.color}55` }} />
              <span className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b border-r" style={{ borderColor: `${HERO_CREST.color}55` }} />

              <div className="relative flex items-center justify-between">
                <p className="eyebrow">Live Classification Preview</p>
                <span className="hud-chip">S-Rank</span>
              </div>

              <div className="relative mx-auto mt-6 h-52 w-52 sm:h-60 sm:w-60">
                <RuneCircle
                  color={HERO_CREST.color}
                  className="absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)] opacity-80"
                />
                <div className="absolute inset-0 grid place-items-center">
                  <RankCrest stage={HERO_CREST} size={176} />
                </div>
              </div>

              <div className="relative mt-5 text-center">
                <p
                  className="font-display text-[46px] font-bold leading-none tracking-tight"
                  style={{ color: HERO_CREST.color, textShadow: `0 0 48px ${HERO_CREST.color}66` }}
                >
                  S-RANK
                </p>
                <p className="mt-2 font-display text-sm font-semibold uppercase tracking-[0.22em] text-ice">
                  {HERO_CREST.subrank}
                </p>
                <p className="mt-1 text-[9px] uppercase tracking-[0.18em] text-mist/55">
                  {HERO_CREST.division}
                </p>
              </div>

              <div className="relative mt-6 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-4">
                <PreviewMetric label="Pushups" value={formatNumber(HERO_CREST.pushups)} color="#38BDF8" />
                <PreviewMetric label="Pullups" value={formatNumber(HERO_CREST.pullups)} color="#A78BFA" />
                <PreviewMetric label="Gym days" value={formatNumber(HERO_CREST.gymDays)} color="#22C55E" />
              </div>
              <p className="relative mt-3 text-center text-[8.5px] uppercase tracking-[0.13em] text-mist/35">
                Stage {HERO_CREST.index + 1} of {HERO_STAGE_COUNT} · all three required
              </p>
            </div>

            <div className="absolute -left-3 top-10 hidden rounded-lg border border-cyan/20 bg-[#080D17]/90 px-3 py-2 shadow-xl backdrop-blur-xl sm:block">
              <p className="flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-[0.14em] text-cyan">
                <Flame className="h-3 w-3" /> Streak protected
              </p>
              <p className="mt-0.5 font-display text-[13px] font-semibold text-ice">Day 14</p>
            </div>
            <div className="absolute -right-3 bottom-14 hidden rounded-lg border border-violet/25 bg-[#080D17]/90 px-3 py-2 shadow-xl backdrop-blur-xl sm:block">
              <p className="flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-[0.14em] text-[#C4B5FD]">
                <Trophy className="h-3 w-3" /> Record acquired
              </p>
              <p className="mt-0.5 font-display text-[11px] font-semibold text-ice">The Perfect Week</p>
            </div>
          </div>
        </div>
      </section>

      {/* Stat strip */}
      <div className="border-y border-white/[0.05] bg-white/[0.012]">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-2 divide-white/[0.05] px-4 sm:grid-cols-4 sm:divide-x sm:px-6 lg:px-8">
          <StripStat icon={Gauge} value="24" label="Measured stages" />
          <StripStat icon={Trophy} value={`${VISIBLE_RECORDS}+1`} label="Visible + sealed records" />
          <StripStat icon={Zap} value="100%" label="Log-derived rank" />
          <StripStat icon={Activity} value="0" label="Purchasable ranks" />
        </div>
      </div>

      {/* Ladder */}
      <section id="ladder" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="max-w-2xl">
          <p className="eyebrow flex items-center gap-2">
            <span className="h-1 w-1 rounded-full bg-cyan shadow-[0_0_8px_2px_rgba(56,189,248,0.6)]" />
            The Assessment Ladder
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-ice sm:text-4xl">
            Twenty-four stages. No shortcuts.
          </h2>
          <p className="mt-3 text-[13px] leading-relaxed text-mist">
            Each division holds four subranks. Advancement requires lifetime pushups, pullups and
            unique gym days to satisfy every threshold simultaneously. One dominant metric is never
            enough.
          </p>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {MAIN_RANK_ORDER.map((key) => {
            const meta = MAIN_RANKS[key];
            const stages = RANK_STAGES.filter((stage) => stage.mainRank === key);
            return (
              <div
                key={key}
                className="group relative overflow-hidden rounded-2xl border bg-[#0A101C]/70 p-4 transition duration-300 hover:-translate-y-0.5"
                style={{
                  borderColor: `${meta.color}20`,
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.03)`,
                }}
              >
                <div
                  className="pointer-events-none absolute -right-12 -top-14 h-32 w-32 rounded-full opacity-[0.14] blur-2xl transition group-hover:opacity-[0.24]"
                  style={{ background: meta.color }}
                />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="grid h-11 w-11 place-items-center rounded-xl border font-display text-xl font-bold"
                      style={{
                        borderColor: `${meta.color}3a`,
                        background: `${meta.color}0e`,
                        color: meta.color,
                        textShadow: `0 0 20px ${meta.color}55`,
                      }}
                    >
                      {key}
                    </span>
                    <div>
                      <p className="font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-ice">
                        {meta.division}
                      </p>
                      <p className="mt-0.5 text-[10px] text-mist/55">{meta.description}</p>
                    </div>
                  </div>
                  <RankCrest stage={stages[stages.length - 1]!} size={38} muted />
                </div>

                <div className="relative mt-4 space-y-1">
                  {stages.map((stage) => (
                    <div
                      key={stage.id}
                      className="flex items-center gap-2 rounded-md px-2 py-1.5 transition hover:bg-white/[0.03]"
                    >
                      <span className="h-1 w-1 rounded-full" style={{ background: meta.color }} />
                      <span className="flex-1 truncate text-[10.5px] font-medium text-ice/85">
                        {stage.subrank}
                      </span>
                      <span className="w-14 text-right font-display text-[9px] text-cyan/75">
                        {formatNumber(stage.pushups)}
                      </span>
                      <span className="w-11 text-right font-display text-[9px] text-[#B7A4FD]">
                        {formatNumber(stage.pullups)}
                      </span>
                      <span className="w-9 text-right font-display text-[9px] text-emerald-400/80">
                        {formatNumber(stage.gymDays)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="relative mt-3 flex items-center gap-3 border-t border-white/[0.05] pt-2 text-[7.5px] uppercase tracking-[0.12em] text-mist/35">
                  <span className="w-14 text-right">Push</span>
                  <span className="w-11 text-right">Pull</span>
                  <span className="w-9 text-right">Gym</span>
                </div>
              </div>
            );
          })}
        </div>

        <div
          className="relative mt-4 overflow-hidden rounded-2xl border p-5 sm:p-6"
          style={{
            borderColor: `${UNMEASURABLE.color}88`,
            background:
              "linear-gradient(120deg, rgba(24,8,42,0.94), rgba(8,6,16,0.98) 55%, rgba(32,8,54,0.9))",
            boxShadow: "0 30px 100px -50px rgba(88,28,135,0.9)",
          }}
        >
          <div className="pointer-events-none absolute -right-10 -top-20 h-60 w-60 opacity-50">
            <RuneCircle color={UNMEASURABLE.accent} className="h-full w-full" />
          </div>
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-purple-400/25 bg-[#180827]">
                <Lock className="h-6 w-6 text-purple-300/80" />
              </span>
              <div>
                <p className="font-display text-[9px] font-semibold uppercase tracking-[0.2em] text-red-300">
                  Error 000 · System sealed
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-purple-200">???</p>
                <p className="mt-1 text-[11px] text-purple-100/50">{UNMEASURABLE.message}</p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-purple-400/25 bg-purple-500/[0.08] px-3 py-1.5 text-[8.5px] font-semibold uppercase tracking-[0.14em] text-purple-300 sm:self-auto">
              <Sparkles className="h-3 w-3" /> Beyond S-Rank · Unlock mechanism withheld
            </span>
          </div>
        </div>
      </section>

      {/* Discipline features */}
      <section id="discipline" className="border-y border-white/[0.05] bg-white/[0.01]">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow">Discipline Engine</p>
              <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-ice sm:text-4xl">
                Built for the work, not the aesthetic.
              </h2>
              <p className="mt-3 text-[13px] leading-relaxed text-mist">
                A system that treats consistency as the primary stat. Every derived value is
                recalculated from the same authoritative training records.
              </p>
            </div>
            <span className="hud-chip flex items-center gap-1.5 self-start sm:self-auto">
              <Check className="h-3 w-3 text-emerald-400" /> Zero paid progression
            </span>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0A101C]/70 p-5 transition duration-300 hover:-translate-y-0.5 hover:border-white/12"
              >
                <div
                  className="pointer-events-none absolute -right-10 -top-12 h-28 w-28 rounded-full opacity-[0.12] blur-2xl transition group-hover:opacity-[0.22]"
                  style={{ background: feature.accent }}
                />
                <span
                  className="relative grid h-10 w-10 place-items-center rounded-xl border"
                  style={{
                    borderColor: `${feature.accent}33`,
                    background: `${feature.accent}0e`,
                    color: feature.accent,
                  }}
                >
                  <feature.icon className="h-4.5 w-4.5" strokeWidth={1.7} />
                </span>
                <h3 className="relative mt-4 font-display text-[12px] font-semibold uppercase tracking-[0.08em] text-ice">
                  {feature.title}
                </h3>
                <p className="relative mt-2 text-[11.5px] leading-relaxed text-mist/75">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Achievements */}
      <section id="archive" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="eyebrow">The Archive</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-ice sm:text-4xl">
              Proof that cannot be deleted.
            </h2>
            <p className="mt-3 text-[13px] leading-relaxed text-mist">
              Thirty-two records across seven rarities. Conditions are visible for measurable
              achievements; the sealed record reveals nothing until it is earned. Achievements never
              influence rank.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
              <ArchiveMetric label="Visible records" value={String(VISIBLE_RECORDS)} icon={Trophy} color="#EAB308" />
              <ArchiveMetric label="Sealed records" value="1" icon={Lock} color="#A855F7" />
              <ArchiveMetric label="Rarities" value="7" icon={Sparkles} color="#38BDF8" />
              <ArchiveMetric label="Deleted on unlock" value="0" icon={ShieldCheck} color="#22C55E" />
            </div>

            <Link
              to={session ? "/achievements" : "/register"}
              className="focus-ring mt-5 inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-cyan/85 transition hover:text-cyan"
            >
              {session ? "Open the archive" : "Begin building the archive"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {FEATURED_ACHIEVEMENTS.map((definition) => {
              const secret = Boolean(definition.secret);
              const meta = RARITIES[definition.rarity];
              return (
                <div
                  key={definition.id}
                  className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0A101C]/75 p-4"
                >
                  {secret ? (
                    <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-violet-deep/30 blur-2xl" />
                  ) : (
                    <div
                      className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-25"
                      style={{ background: `radial-gradient(70% 100% at 50% 0%, ${meta.color}, transparent 70%)` }}
                    />
                  )}
                  <div className="relative flex justify-center">
                    <AchievementGlyph
                      icon={secret ? "eye" : definition.icon}
                      rarity={definition.rarity}
                      size={82}
                      locked={secret}
                    />
                  </div>
                  <div className="relative mt-3 flex justify-center">
                    <RarityBadge rarity={definition.rarity} locked={secret} />
                  </div>
                  <h3 className="relative mt-2 text-center font-display text-[11px] font-semibold uppercase tracking-[0.07em] text-ice">
                    {secret ? "Sealed Record" : definition.name}
                  </h3>
                  <p className="relative mt-1 line-clamp-2 text-center text-[10px] leading-relaxed text-mist/65">
                    {secret ? "Condition classified by the System." : definition.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-white/[0.05] bg-white/[0.01]">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <p className="eyebrow">Protocol</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-ice sm:text-4xl">
              Three steps to ascension.
            </h2>
          </div>
          <div className="mt-8 grid gap-3 md:grid-cols-3">
            {STEPS.map((step) => (
              <div key={step.number} className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0A101C]/70 p-5">
                <span className="pointer-events-none absolute right-4 top-2 font-display text-5xl font-bold text-white/[0.035]">
                  {step.number}
                </span>
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-cyan/25 bg-cyan/[0.06] text-cyan">
                  <step.icon className="h-4.5 w-4.5" strokeWidth={1.7} />
                </span>
                <h3 className="mt-4 font-display text-[13px] font-semibold uppercase tracking-[0.1em] text-ice">
                  {step.title}
                </h3>
                <p className="mt-2 text-[11.5px] leading-relaxed text-mist/75">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Honesty */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl border border-cyan/15 bg-[#08111C]/80 p-5 sm:p-7">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan/[0.06] blur-3xl" />
          <div className="relative grid gap-5 lg:grid-cols-[auto_1fr_auto] lg:items-center">
            <span className="grid h-12 w-12 place-items-center rounded-xl border border-cyan/25 bg-cyan/[0.07] text-cyan">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div>
              <p className="eyebrow text-cyan">Trust-Based System</p>
              <h3 className="mt-1.5 font-display text-base font-semibold text-ice">
                The System records what you report. It cannot verify what you did.
              </h3>
              <p className="mt-1.5 max-w-3xl text-[11.5px] leading-relaxed text-mist/70">
                FITBRINE is designed around honesty. There are no sensors, no device integrations and
                no anti-cheat theatre. The value of your rank comes from logging truthfully. Edits
                and deletions immediately recalculate totals, rank, streaks and eligibility.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-emerald-400/15 bg-emerald-400/[0.04] px-3 py-2 text-[9px] font-semibold uppercase tracking-[0.12em] text-emerald-300/80">
              <Target className="h-3.5 w-3.5" /> Integrity over illusion
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-cyan/20 bg-[#07101B] px-6 py-12 text-center sm:px-10 sm:py-16">
          <div className="pointer-events-none absolute inset-0 bg-aurora opacity-80" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 opacity-25">
            <RuneCircle color="#38BDF8" className="h-full w-full" />
          </div>
          <div className="relative">
            <p className="font-display text-[9px] font-semibold uppercase tracking-[0.34em] text-cyan">
              The System is listening
            </p>
            <h2 className="mx-auto mt-4 max-w-2xl font-display text-3xl font-semibold leading-tight text-ice sm:text-4xl">
              Your first rep is the first line of your record.
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-[12.5px] leading-relaxed text-mist">
              Awaken at E-Rank Recruit. Let every pushup, pullup and gym day move the ladder. The
              archive remembers.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
              <Link to={primaryHref}>
                <span className="focus-ring inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-cyan to-[#2F9FE0] px-7 text-sm font-semibold text-[#041019] shadow-[0_18px_50px_-20px_rgba(56,189,248,0.9)] transition hover:from-[#5CCBFB] hover:to-cyan sm:w-auto">
                  <Sparkles className="h-4 w-4" /> {primaryLabel}
                </span>
              </Link>
              <a
                href="#ladder"
                className="focus-ring inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-6 text-sm font-medium text-ice transition hover:border-white/20 hover:bg-white/[0.07] sm:w-auto"
              >
                Review the ladder <ChevronRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06]">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <Logo compact />
            <p className="mt-2 max-w-sm text-[10px] leading-relaxed text-mist/45">
              A Solo Leveling-inspired Hunter System fitness tracker. Built for honest training and
              permanent progress.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[9px] uppercase tracking-[0.13em] text-mist/40">
            <Link to="/login" className="transition hover:text-ice">Sign in</Link>
            <Link to="/register" className="transition hover:text-ice">Register</Link>
            <a href="#ladder" className="transition hover:text-ice">Ranks</a>
            <a href="#archive" className="transition hover:text-ice">Archive</a>
            <span>© {new Date().getFullYear()} FitBrine</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="font-display text-lg font-semibold text-ice">{value}</p>
      <p className="mt-0.5 text-[8px] uppercase tracking-[0.16em] text-mist/45">{label}</p>
    </div>
  );
}

function PreviewMetric({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-lg border border-white/[0.05] bg-black/20 px-2 py-2 text-center">
      <p className="font-display text-[12px] font-semibold" style={{ color }}>
        {value}
      </p>
      <p className="mt-0.5 text-[7px] uppercase tracking-[0.12em] text-mist/45">{label}</p>
    </div>
  );
}

function StripStat({ icon: Icon, value, label }: { icon: LucideIcon; value: string; label: string }) {
  return (
    <div className="flex items-center gap-3 px-2 py-4 sm:px-6">
      <Icon className="h-4 w-4 shrink-0 text-cyan/60" strokeWidth={1.7} />
      <div>
        <p className="font-display text-[15px] font-semibold text-ice">{value}</p>
        <p className="mt-0.5 text-[8px] uppercase tracking-[0.12em] text-mist/40">{label}</p>
      </div>
    </div>
  );
}

function ArchiveMetric({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
      <span
        className="grid h-7 w-7 place-items-center rounded-md border"
        style={{ borderColor: `${color}2b`, background: `${color}0d`, color }}
      >
        <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
      </span>
      <p className="mt-2 font-display text-[14px] font-semibold text-ice">{value}</p>
      <p className="mt-0.5 text-[8px] uppercase tracking-[0.11em] text-mist/45">{label}</p>
    </div>
  );
}
