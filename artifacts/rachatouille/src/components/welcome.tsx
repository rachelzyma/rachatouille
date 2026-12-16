import { motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { useAppState, actions } from '@/lib/store';
import { activePlan, croissantStreak, quoteOfTheDay, resolvePlanDays, streakLabel, wordOfTheDay } from '@/lib/daily';
import { formatLongFr, toDateKey } from '@/lib/dates';
import { Bouquet, Croissant, Flower } from './illustrations';

export function CroissantRow({ count, max = 10, size = 26 }: { count: number; max?: number; size?: number }) {
  const shown = Math.min(count, max);
  return (
    <div className="flex flex-wrap items-center justify-center gap-0.5" data-testid="croissant-row">
      {Array.from({ length: Math.max(shown, 1) }).map((_, i) => (
        <motion.span
          key={i}
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.6 + i * 0.07, type: 'spring', stiffness: 400, damping: 14 }}
        >
          <Croissant size={size} muted={count === 0} />
        </motion.span>
      ))}
      {count > max && <span className="ml-1 font-display text-sm opacity-80">+{count - max}</span>}
    </div>
  );
}

export default function Welcome() {
  const { state } = useAppState();
  const today = toDateKey();
  const q = quoteOfTheDay(today);
  const plan = activePlan(state);
  const todayPlanDay = plan ? resolvePlanDays(plan).find((d) => d.date === today)?.day : undefined;
  const w = todayPlanDay?.motDuJour ?? wordOfTheDay(state.vocab, today);
  const expression = todayPlanDay?.expressionDuJour;
  const streak = croissantStreak(state, today);
  const proceed = () => actions.markWelcomeSeen();
  const scrollRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef(0);
  const touchStartedAtBottom = useRef(false);
  // Freeze the page behind, so iPhone scrolls the launch page and not the app under it.
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = previous; };
  }, []);
  const item = (d: number) => ({
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: d, duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <motion.div
      className="fixed inset-0 z-40 overflow-hidden"
      exit={{ y: '-100%', transition: { duration: 0.55, ease: [0.65, 0, 0.35, 1] } }}
      style={{
        background:
          'radial-gradient(110% 60% at 0% 0%, hsl(354 80% 86%) 0%, transparent 60%), radial-gradient(90% 55% at 100% 12%, hsl(24 88% 87%) 0%, transparent 60%), radial-gradient(80% 50% at 0% 55%, hsl(160 50% 84%) 0%, transparent 60%), radial-gradient(90% 55% at 100% 70%, hsl(202 62% 86%) 0%, transparent 60%), radial-gradient(110% 60% at 30% 105%, hsl(248 50% 86%) 0%, transparent 60%), hsl(48 86% 92%)',
      }}
    >
      <motion.div
        className="absolute inset-0 flex flex-col [&>*]:shrink-0 overflow-y-auto overscroll-contain px-6 pt-safe pb-[calc(env(safe-area-inset-bottom)+20px)]" style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
        ref={scrollRef}
        onTouchStart={(e) => {
          touchStartY.current = e.touches[0]?.clientY ?? 0;
          const el = scrollRef.current;
          touchStartedAtBottom.current = !!el && el.scrollTop + el.clientHeight >= el.scrollHeight - 24;
        }}
        onTouchEnd={(e) => {
          const delta = (e.changedTouches[0]?.clientY ?? 0) - touchStartY.current;
          const el = scrollRef.current;
          if (touchStartedAtBottom.current && delta < -80 && el && el.scrollTop + el.clientHeight >= el.scrollHeight - 24) proceed();
          touchStartedAtBottom.current = false;
        }}
      >
        <motion.div {...item(0.05)} className="mt-6 flex items-center justify-between">
          <span className="font-display text-[13px] uppercase tracking-[0.22em] text-primary/80">{formatLongFr(today)}</span>
          <Flower size={22} />
        </motion.div>
        <motion.h1 {...item(0.12)} className="mt-3 font-display text-[44px] font-medium leading-none text-primary">
          Bonjour,
          <br />
          <span className="italic text-[hsl(354_60%_60%)]">ma belle.</span>
        </motion.h1>

        <motion.figure {...item(0.25)} className="relative mt-7 rounded-[26px] bg-[hsl(40_80%_98%/0.75)] p-6 shadow-[0_10px_30px_-12px_hsl(268_30%_30%/0.35)] backdrop-blur-sm">
          <div className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">La citation du jour</div>
          <blockquote className="mt-3 font-display text-[22px] leading-snug text-foreground" data-testid="text-quote">
            « {q.citation} »
          </blockquote>
          <figcaption className="mt-3 text-[15px] italic text-muted-foreground" data-testid="text-quote-author">— {q.auteur}</figcaption>
          <Bouquet size={50} className="absolute -right-3 -top-6" />
        </motion.figure>

        <motion.div {...item(0.38)} className="mt-4 rounded-[26px] bg-[hsl(248_50%_88%/0.9)] p-6 text-[hsl(262_30%_22%)] shadow-[0_10px_30px_-14px_hsl(262_30%_30%/0.35)]">
          <div className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-[hsl(268_32%_42%)]">{todayPlanDay?.motDuJour ? 'Le mot du jour' : 'Le mot du jour · du Garde-Manger'}</div>
          {w ? (
            <>
              <div className="mt-2 font-display text-[28px] leading-tight" data-testid="text-word">{w.term}</div>
              {w.meaning && <p className="mt-1 text-[16px] opacity-90">{w.meaning}</p>}
              {w.example && <p className="mt-2 text-[15px] italic opacity-75">« {w.example} »</p>}
            </>
          ) : (
            <p className="mt-2 text-[16px] italic opacity-85">Ton Garde-Manger est vide — garde un mot dans Mon Carnet et il reviendra te voir ici.</p>
          )}
        </motion.div>

        {expression && (
          <motion.div {...item(0.45)} className="mt-4 rounded-[26px] bg-[hsl(160_46%_89%/0.9)] p-6 text-[hsl(160_39%_22%)] shadow-[0_10px_30px_-14px_hsl(160_30%_30%/0.3)]">
            <div className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-[hsl(160_39%_34%)]">L’expression du jour</div>
            <div className="mt-2 font-display text-[25px] leading-tight" data-testid="text-expression">{expression.term}</div>
            {expression.meaning && <p className="mt-1 text-[16px] opacity-90">{expression.meaning}</p>}
            {expression.example && <p className="mt-2 text-[15px] italic opacity-75">« {expression.example} »</p>}
          </motion.div>
        )}

        <motion.div {...item(0.5)} className="mt-4 rounded-[26px] bg-[hsl(48_95%_88%/0.8)] p-5 text-center">
          <CroissantRow count={streak.count} />
          <div className="mt-2 font-display text-[19px] text-[hsl(28_60%_30%)]" data-testid="text-streak">{streakLabel(streak.count)}</div>
          {!streak.studiedToday && streak.count > 0 && (
            <p className="mt-0.5 text-[14px] italic text-[hsl(28_40%_38%)]">Le croissant d’aujourd’hui sort bientôt du four.</p>
          )}
        </motion.div>

        <div className="flex-1" />
        <motion.div {...item(0.65)} className="mt-6 flex justify-center">
          <motion.button
            type="button"
            data-testid="button-welcome-proceed"
            onClick={proceed}
            animate={{ y: [0, -4, 0] }}
            transition={{ repeat: Infinity, duration: 2 }}
            className="min-h-10 px-4 text-[13px] italic text-primary/70"
          >
            fais défiler jusqu’en bas, puis glisse vers le haut
          </motion.button>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
