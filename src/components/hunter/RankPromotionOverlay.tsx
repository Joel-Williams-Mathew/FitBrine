import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ChevronRight, Sparkles } from "lucide-react";
import { useHunter } from "@/context/HunterContext";
import { getRankStage, rankName } from "@/domain/ranks";
import { RankCrest } from "@/components/brand/RankCrest";
import { RuneCircle } from "@/components/brand/RuneCircle";
import { Button } from "@/components/ui/Button";

const PARTICLES = Array.from({ length: 18 }, (_, index) => ({
  left: (index * 47 + 5) % 100,
  top: (index * 29 + 12) % 100,
  delay: (index % 7) * 0.16,
  size: index % 4 === 0 ? 3 : 1.5,
}));

export function RankPromotionOverlay() {
  const { promotion, dismissPromotion } = useHunter();
  const navigate = useNavigate();

  return (
    <AnimatePresence>
      {promotion ? (
        <motion.div
          className="fixed inset-0 z-[150] grid place-items-center overflow-y-auto p-4 sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-[#03050B]/92 backdrop-blur-xl" />
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{
              background: `radial-gradient(60% 60% at 50% 45%, ${getRankStage(
                promotion.newStageIndex,
              ).color}22, transparent 70%)`,
            }}
          />

          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 24 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.97, opacity: 0, y: 10 }}
            transition={{ type: "spring", stiffness: 220, damping: 26 }}
            className="relative w-full max-w-lg"
          >
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#080D17]/95 px-5 py-8 text-center shadow-[0_50px_140px_-40px_rgba(0,0,0,1)] sm:px-10 sm:py-10">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan/50 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-violet/40 to-transparent" />
              {PARTICLES.map((particle, index) => (
                <motion.span
                  key={index}
                  className="pointer-events-none absolute rounded-full bg-cyan"
                  style={{
                    left: `${particle.left}%`,
                    top: `${particle.top}%`,
                    width: particle.size,
                    height: particle.size,
                  }}
                  animate={{ opacity: [0, 0.8, 0], y: [0, -26] }}
                  transition={{
                    duration: 2.8,
                    delay: particle.delay,
                    repeat: Infinity,
                    ease: "easeOut",
                  }}
                />
              ))}

              <p className="font-display text-[9px] font-semibold uppercase tracking-[0.36em] text-cyan">
                System Announcement
              </p>

              <div className="relative mx-auto mt-5 h-48 w-48 sm:h-56 sm:w-56">
                <RuneCircle
                  color={getRankStage(promotion.newStageIndex).color}
                  className="absolute inset-0 h-full w-full"
                />
                <motion.div
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.2, type: "spring", stiffness: 180, damping: 16 }}
                  className="absolute inset-0 grid place-items-center"
                >
                  <RankCrest stage={getRankStage(promotion.newStageIndex)} size={142} />
                </motion.div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 }}
              >
                <p className="font-display text-[10px] uppercase tracking-[0.3em] text-amber-300/90">
                  {promotion.previousRank !== promotion.newRank
                    ? "Division Ascension"
                    : "Rank Promotion"}
                </p>
                <h2
                  className="mt-2 font-display text-[30px] font-bold uppercase tracking-[0.08em] text-ice sm:text-[36px]"
                  style={{
                    textShadow: `0 0 40px ${getRankStage(promotion.newStageIndex).color}55`,
                  }}
                >
                  {promotion.newRank}-RANK
                </h2>
                <p className="mt-1 font-display text-sm uppercase tracking-[0.2em] text-mist">
                  {promotion.newSubrank}
                </p>

                <div className="mx-auto mt-5 flex items-center justify-center gap-3 text-[11px] text-mist">
                  <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1">
                    {rankName(getRankStage(promotion.previousStageIndex))}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-cyan" />
                  <span
                    className="rounded-full border px-3 py-1 font-medium"
                    style={{
                      borderColor: `${getRankStage(promotion.newStageIndex).color}44`,
                      color: getRankStage(promotion.newStageIndex).color,
                      background: `${getRankStage(promotion.newStageIndex).color}10`,
                    }}
                  >
                    {rankName(getRankStage(promotion.newStageIndex))}
                  </span>
                </div>

                <p className="mx-auto mt-5 max-w-sm text-xs leading-relaxed text-mist">
                  The System has verified all three assessment requirements. Your new classification
                  has been recorded in the Hunter archive.
                </p>

                <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:justify-center">
                  <Button onClick={dismissPromotion} size="lg">
                    <Sparkles className="h-4 w-4" /> Continue Ascension
                  </Button>
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => {
                      dismissPromotion();
                      navigate("/rank");
                    }}
                  >
                    View Rank Record <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
