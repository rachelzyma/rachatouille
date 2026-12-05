import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Clock, RotateCcw } from 'lucide-react';
import { useAppState } from '@/lib/store';
import { activePlan, croissantStreak, dayIndexForDate, progressKey, quoteOfTheDay, resolvePlanDays, streakLabel, wordOfTheDay } from '@/lib/daily';
import { formatLongFr, formatShortFr, toDateKey } from '@/lib/dates';
import type { ResolvedDay } from '@/lib/types';
import ActivityCard from '@/components/activity-card';
import { EmptyState, Eyebrow, Sheet } from '@/components/kit';
import { Croissant, Flower, TourEiffel } from '@/components/illustrations';
import { CroissantRow } from '@/components/welcome';
import { cn } from '@/lib/utils';
import { Link } from 'wouter';

function Peek({ d, side, onClick }: { d: ResolvedDay; side: 'left' | 'right'; onClick: () => void }) {
  return (
    <button
      data-testid={`button-peek-${side}`}
      onClick={onClick}
      className={cn(
        'fixed top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-1 border border-[hsl(30_35%_84%/0.7)] bg-[hsl(40_70%_98%/0.55)] px-1.5 py-3 text-primary/80 backdrop-blur-sm',
        side === 'left' ? 'left-0 rounded-r-2xl' : 'right-0 rounded-l-2xl',
      )}
    >
      {side === 'left' ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
      <span className="font-display text-[10px] leading-tight [writing-mode:vertical-rl] rotate-180">
        {d.day.label} · {formatShortFr(d.date)}
      </span>
    </button>
  );
}

export default function Plaisirs() {
  const { state } = useAppState();
  const plan = activePlan(state);
  const today = toDateKey();
  const days = useMemo(() => (plan ? resolvePlanDays(plan) : []), [plan]);
  const todayIdx = plan ? dayIndexForDate(plan, today) : 0;
  const [idx, setIdx] = useState(todayIdx);
  const [dir, setDir] = useState(0);
  const [dailyOpen, setDailyOpen] = useState(false);
  const streak = croissantStreak(state, today);
  const q = quoteOfTheDay(today);
  const w = wordOfTheDay(state.vocab, today);

  if (!plan || days.length === 0) {
    return (
      <div className="px-5 pt-safe">
        <div className="pt-16">
          <EmptyState art={<TourEiffel size={60} />} title="Pas encore de plan" text="Importe ton plan de la semaine dans Mon Carnet, et la table sera dressée." />
          <Link href="/carnet" className="mt-4 block text-center font-display text-accent" data-testid="link-go-import">Aller à Mon Carnet</Link>
        </div>
      </div>
    );
  }

  const safeIdx = Math.min(idx, days.length - 1);
  const cur = days[safeIdx];
  const go = (n: number) => {
    if (n < 0 || n >= days.length) return;
    setDir(n > safeIdx ? 1 : -1);
    setIdx(n);
  };
  const core = cur.day.activities.filter((a) => a.isCore);
  const extra = cur.day.activities.filter((a) => !a.isCore);
  const total = cur.day.activities.reduce((n, a) => n + a.estimatedMinutes, 0);
  const coreMin = core.reduce((n, a) => n + a.estimatedMinutes, 0);
  const doneCount = cur.day.activities.filter((a) => state.progress[progressKey(plan.planId, a.activityId)]?.status === 'done').length;
  const skippedCount = cur.day.activities.filter((a) => state.progress[progressKey(plan.planId, a.activityId)]?.status === 'skipped').length;
  const rel = cur.date === today ? 'Aujourd’hui' : safeIdx < todayIdx ? 'Un peu plus tôt' : 'Bientôt';

  return (
    <div className="relative">
      {safeIdx > 0 && <Peek d={days[safeIdx - 1]} side="left" onClick={() => go(safeIdx - 1)} />}
      {safeIdx < days.length - 1 && <Peek d={days[safeIdx + 1]} side="right" onClick={() => go(safeIdx + 1)} />}

      <header className="pt-safe px-5">
        <div className="flex items-center justify-between pt-3">
          <div className="flex items-center gap-2">
            <Croissant size={26} />
            <span className="font-display text-[19px] font-medium tracking-tight text-primary">Rachatouille</span>
          </div>
          <button
            data-testid="button-open-daily"
            onClick={() => setDailyOpen(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-card/80 px-3.5 font-display text-[13px] text-primary"
          >
            <Flower size={15} /> Citation & mot
          </button>
        </div>
        <p className="mt-2 max-w-[36ch] truncate text-[14px] italic text-muted-foreground">{plan.title}</p>

        {/* ribbon */}
        <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1">
          {days.map((d, i) => {
            const allDone = d.day.activities.length > 0 && d.day.activities.every((a) => state.progress[progressKey(plan.planId, a.activityId)]?.status === 'done');
            return (
              <button
                key={d.day.dayId}
                data-testid={`button-day-${i}`}
                onClick={() => go(i)}
                className={cn(
                  'relative flex min-w-[52px] flex-col items-center rounded-2xl border px-2 py-2 transition-colors',
                  i === safeIdx ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card/70 text-foreground/80',
                )}
              >
                <span className="font-display text-[11px] uppercase tracking-wider opacity-80">{formatShortFr(d.date).split(' ')[0]}</span>
                <span className="font-display text-[18px] leading-none">{formatShortFr(d.date).split(' ')[1]}</span>
                <span className="mt-1 h-4">
                  {allDone ? <Croissant size={16} /> : d.date === today ? <span className="mt-1.5 block h-1.5 w-1.5 rounded-full bg-accent" /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.section
          key={cur.day.dayId}
          custom={dir}
          initial={{ opacity: 0, x: dir * 60 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * -60 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          drag="x"
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.25}
          onDragEnd={(_, i) => {
            if (i.offset.x < -70 || i.velocity.x < -450) go(safeIdx + 1);
            else if (i.offset.x > 70 || i.velocity.x > 450) go(safeIdx - 1);
          }}
          className="touch-pan-y px-5 pt-5"
        >
          <div className="flex items-end justify-between gap-3">
            <div>
              <Eyebrow>{rel} · {cur.day.label}</Eyebrow>
              <h1 className="mt-1 font-display text-[34px] font-medium capitalize leading-[1.05] text-primary" data-testid="text-day-date">
                {formatLongFr(cur.date)}
              </h1>
            </div>
            {cur.date !== today && (
              <button data-testid="button-today" onClick={() => go(todayIdx)} className="mb-1 inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-accent px-3 font-display text-[13px] text-accent-foreground">
                <RotateCcw size={13} /> Aujourd’hui
              </button>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Clock size={15} /> ~{coreMin} min essentielles{total > coreMin ? ` · ${total} min en tout` : ''}</span>
            <span data-testid="text-day-progress">{doneCount}/{cur.day.activities.length} savouré{doneCount > 1 ? 's' : ''}{skippedCount ? ` · ${skippedCount} passé${skippedCount > 1 ? 's' : ''}` : ''}</span>
          </div>

          {cur.date === today && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[hsl(48_95%_88%/0.7)] px-4 py-2.5">
              <Croissant size={24} muted={streak.count === 0} />
              <span className="font-display text-[15px] text-[hsl(28_60%_30%)]">{streakLabel(streak.count)}</span>
            </div>
          )}

          <div className="mt-6 flex items-center gap-2">
            <Flower size={18} />
            <h2 className="font-display text-[20px] text-primary">L’Essentiel</h2>
            <div className="h-px flex-1 bg-border" />
          </div>
          <div className="mt-3 space-y-4">
            {core.length === 0 ? (
              <p className="text-[15px] italic text-muted-foreground">Rien d’essentiel aujourd’hui — journée libre.</p>
            ) : (
              core.map((a, i) => <ActivityCard key={a.activityId} planId={plan.planId} a={a} p={state.progress[progressKey(plan.planId, a.activityId)]} index={i} />)
            )}
          </div>

          {extra.length > 0 && (
            <>
              <div className="mt-8 flex items-center gap-2">
                <Flower size={18} color="hsl(160 44% 60%)" />
                <h2 className="font-display text-[20px] text-primary">En plus, si l’envie te prend</h2>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="mt-3 space-y-4">
                {extra.map((a, i) => <ActivityCard key={a.activityId} planId={plan.planId} a={a} p={state.progress[progressKey(plan.planId, a.activityId)]} index={i + core.length} />)}
              </div>
            </>
          )}
          <p className="mt-8 text-center text-[13px] italic text-muted-foreground">Glisse à gauche ou à droite pour feuilleter les jours.</p>
        </motion.section>
      </AnimatePresence>

      <Sheet open={dailyOpen} onClose={() => setDailyOpen(false)} title="Pour la route">
        <div className="space-y-4">
          <figure className="rounded-3xl bg-[hsl(354_82%_96%)] p-5">
            <Eyebrow>La citation du jour</Eyebrow>
            <blockquote className="mt-2 font-display text-[20px] leading-snug">« {q.citation} »</blockquote>
            <figcaption className="mt-2 text-[15px] italic text-muted-foreground">— {q.auteur}</figcaption>
          </figure>
          <div className="rounded-3xl bg-[hsl(248_50%_88%)] p-5 text-[hsl(262_30%_22%)]">
            <div className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-[hsl(268_32%_42%)]">Le mot du jour</div>
            {w ? (
              <>
                <div className="mt-1 font-display text-[26px]">{w.term}</div>
                {w.meaning && <p className="opacity-90">{w.meaning}</p>}
                {w.example && <p className="mt-1 text-[15px] italic opacity-75">« {w.example} »</p>}
              </>
            ) : (
              <p className="mt-1 italic opacity-85">Garde un mot dans Mon Carnet pour qu’il revienne ici.</p>
            )}
          </div>
          <div className="rounded-3xl bg-[hsl(48_95%_88%)] p-5 text-center">
            <CroissantRow count={streak.count} />
            <div className="mt-2 font-display text-[17px] text-[hsl(28_60%_30%)]">{streakLabel(streak.count)}</div>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
