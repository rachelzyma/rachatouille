import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Clock, ExternalLink, Minus, Plus, Info } from 'lucide-react';
import { actions } from '@/lib/store';
import type { ActivityProgress, Difficulty, Enjoyment, PlanActivity } from '@/lib/types';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import { Btn, Chip, inputCls } from './kit';
import { Croissant, Flower } from './illustrations';

export { TYPE_LABEL } from '@/lib/progress';
import { TYPE_LABEL } from '@/lib/progress';
const TYPE_TINT: Record<string, string> = {
  listening: 'bg-[hsl(202_57%_90%)] text-[hsl(202_52%_32%)]',
  video: 'bg-[hsl(354_82%_94%)] text-[hsl(354_57%_42%)]',
  speaking: 'bg-[hsl(48_90%_86%)] text-[hsl(30_55%_30%)]',
  'deep-session': 'bg-[hsl(268_30%_90%)] text-[hsl(268_33%_30%)]',
  reflection: 'bg-[hsl(160_44%_86%)] text-[hsl(160_39%_26%)]',
};

const ENJOY: { v: Enjoyment; l: string }[] = [
  { v: 'aime', l: 'J’ai aimé' },
  { v: 'neutre', l: 'Bof, neutre' },
  { v: 'pas_aime', l: 'Pas pour moi' },
];
const DIFF: { v: Difficulty; l: string }[] = [
  { v: 'trop_facile', l: 'Trop facile' },
  { v: 'juste_bien', l: 'Juste bien' },
  { v: 'trop_difficile', l: 'Trop difficile' },
];

export default function ActivityCard({
  planId,
  a,
  p,
  index,
}: {
  planId: string;
  a: PlanActivity;
  p?: ActivityProgress;
  index: number;
}) {
  const done = p?.status === 'done';
  const skipped = p?.status === 'skipped';
  const minutes = p?.minutesSpent ?? (done ? a.estimatedMinutes : 0);
  const [open, setOpen] = useState(false);
  const [fbOpen, setFbOpen] = useState(false);
  // Feedback is saved on every tap/keystroke (no "send" step), so leaving the card never loses it.
  const enjoy = p?.feedback?.enjoyment;
  const diff = p?.feedback?.difficulty;
  const note = p?.feedback?.note ?? '';
  const hasFeedback = !!(enjoy || diff || note.trim());
  const saveFb = (patch: { enjoyment?: Enjoyment; difficulty?: Difficulty; note?: string }) => actions.setFeedback(planId, a.activityId, patch);
  const [burst, setBurst] = useState(0);
  const id = a.activityId;

  const toggle = () => {
    if (done) actions.setActivityStatus(planId, id, 'not_started');
    else {
      actions.setActivityStatus(planId, id, 'done', a.estimatedMinutes);
      setBurst((b) => b + 1);
      setFbOpen(true); // ask how it went right away — it's what the next plan is built on
      navigator.vibrate?.(12);
    }
  };
  const skip = () => {
    actions.setActivityStatus(planId, id, skipped ? 'not_started' : 'skipped');
    if (!skipped) toast({ title: 'Passé, sans regret', description: 'Rien ne s’accumule : on avance.' });
  };
  const closeFb = () => {
    if (hasFeedback) toast({ title: 'Merci !', description: 'Ton ressenti est bien noté dans le carnet.' });
    setFbOpen(false);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.08 * index, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      data-testid={`card-activity-${id}`}
      className={cn(
        'relative overflow-hidden rounded-[26px] border bg-card shadow-[0_10px_28px_-18px_hsl(268_30%_25%/0.5)] transition-colors',
        done ? 'border-[hsl(160_42%_70%)]' : 'border-card-border',
        skipped && 'opacity-75',
      )}
    >
      {done && <div className="gingham absolute inset-x-0 top-0 h-2 opacity-70" />}
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('rounded-full px-2.5 py-1 font-display text-[12px] font-medium', TYPE_TINT[a.type] ?? 'bg-muted text-muted-foreground')}>
            {TYPE_LABEL[a.type] ?? a.type}
          </span>
          <span className="inline-flex items-center gap-1 text-[14px] text-muted-foreground">
            <Clock size={14} /> {a.estimatedMinutes} min
          </span>
          {skipped && (
            <span data-testid={`badge-skipped-${id}`} className="rounded-full bg-[hsl(24_88%_90%)] px-2.5 py-1 font-display text-[12px] text-[hsl(20_50%_34%)]">Passé, sans regret</span>
          )}
        </div>
        <h3 className={cn('mt-3 font-display text-[23px] font-medium leading-tight', done ? 'text-[hsl(160_36%_32%)]' : 'text-foreground')}>
          {a.title}
        </h3>
        <div className="mt-2 rounded-2xl bg-muted/60 px-4 py-3">
          <div className="text-[15px] leading-snug text-foreground/90" data-testid={`text-resource-${id}`}>{a.resource.title}</div>
          {a.resource.publisher && <div className="mt-0.5 text-[13px] italic text-muted-foreground">{a.resource.publisher}</div>}
          {a.resource.url ? (
            <a
              href={a.resource.url}
              target="_blank"
              rel="noopener noreferrer"
              data-testid={`link-resource-${id}`}
              className="mt-2.5 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-4 font-display text-[14px] text-primary-foreground"
            >
              Ouvrir la ressource <ExternalLink size={14} />
            </a>
          ) : null}
        </div>

        <p className="mt-4 text-[17px] leading-relaxed text-foreground/90">{a.instructions}</p>

        {a.reflectionPrompt && (
          <div className="mt-4 border-l-2 border-accent pl-4">
            <div className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">À méditer</div>
            <p className="mt-1 font-display text-[17px] italic leading-snug text-primary">{a.reflectionPrompt}</p>
          </div>
        )}

        <button
          data-testid={`button-details-${id}`}
          onClick={() => setOpen((o) => !o)}
          className="mt-3 inline-flex min-h-10 items-center gap-1 text-[14px] text-muted-foreground"
        >
          Détails & extensions <ChevronDown size={16} className={cn('transition-transform', open && 'rotate-180')} />
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="space-y-3 pb-1 pt-1">
                {a.skillFocus && a.skillFocus.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {a.skillFocus.map((s) => (
                      <span key={s} className="rounded-full border border-[hsl(160_39%_72%)] bg-[hsl(160_44%_92%)] px-2.5 py-0.5 text-[13px] text-[hsl(160_39%_28%)]">{s}</span>
                    ))}
                  </div>
                )}
                {a.optionalExtensions && a.optionalExtensions.length > 0 && (
                  <ul className="space-y-1.5">
                    {a.optionalExtensions.map((e) => (
                      <li key={e} className="flex gap-2 text-[15px] text-foreground/85">
                        <Flower size={15} className="mt-1 shrink-0" /> {e}
                      </li>
                    ))}
                  </ul>
                )}
                {a.resource.availabilityNote && (
                  <p className="flex gap-2 text-[14px] italic text-muted-foreground">
                    <Info size={15} className="mt-0.5 shrink-0" /> {a.resource.availabilityNote}
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Controls */}
      <div className="border-t border-dashed border-border bg-[hsl(38_60%_96%)] px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <motion.button
            whileTap={{ scale: 0.94 }}
            data-testid={`button-done-${id}`}
            onClick={toggle}
            className={cn(
              'relative inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-display text-[16px] transition-colors',
              done
                ? 'bg-[hsl(160_40%_46%)] text-[hsl(40_70%_98%)] shadow-[0_3px_0_hsl(160_40%_32%)]'
                : 'border-2 border-dashed border-primary/40 text-primary',
            )}
          >
            <span className={cn('grid h-6 w-6 place-items-center rounded-full', done ? 'bg-[hsl(40_70%_98%)] text-[hsl(160_40%_40%)]' : 'border-2 border-primary/40')}>
              {done && <Check size={15} strokeWidth={3} />}
            </span>
            Terminé
            <AnimatePresence>
              {burst > 0 && done && (
                <motion.span
                  key={burst}
                  className="pointer-events-none absolute -top-2 left-1/2"
                  initial={{ y: 0, opacity: 1, scale: 0.5 }}
                  animate={{ y: -46, opacity: 0, scale: 1.3, rotate: 20 }}
                  transition={{ duration: 0.9 }}
                >
                  <Croissant size={30} />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
          <div className="flex items-center gap-1 rounded-full border border-border bg-card px-1 py-1">
            <button aria-label="Moins 5 minutes" data-testid={`button-minus-${id}`} onClick={() => actions.setMinutesSpent(planId, id, minutes - 5)} className="grid h-9 w-9 place-items-center rounded-full text-primary active:bg-muted">
              <Minus size={16} />
            </button>
            <span className="min-w-[56px] text-center font-display text-[15px] tabular-nums" data-testid={`text-minutes-${id}`}>{minutes} min</span>
            <button aria-label="Plus 5 minutes" data-testid={`button-plus-${id}`} onClick={() => actions.setMinutesSpent(planId, id, minutes + 5)} className="grid h-9 w-9 place-items-center rounded-full text-primary active:bg-muted">
              <Plus size={16} />
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button data-testid={`button-feedback-${id}`} onClick={() => setFbOpen((o) => !o)} className="inline-flex min-h-10 items-center gap-1 font-display text-[15px] text-accent">
            {hasFeedback ? 'Modifier mon ressenti' : 'Mon ressenti'} <ChevronDown size={16} className={cn('transition-transform', fbOpen && 'rotate-180')} />
          </button>
          {!done && (
            <button data-testid={`button-skip-${id}`} onClick={skip} className="inline-flex min-h-10 items-center px-2 text-[14px] italic text-muted-foreground underline decoration-dotted underline-offset-4">
              {skipped ? 'Finalement, je la garde' : 'Passer pour cette fois'}
            </button>
          )}
        </div>
        <AnimatePresence initial={false}>
          {fbOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap gap-2">
                  {ENJOY.map((o) => (
                    <Chip key={o.v} color="tomato" active={enjoy === o.v} onClick={() => saveFb({ enjoyment: enjoy === o.v ? undefined : o.v })} testId={`chip-enjoy-${o.v}-${id}`}>{o.l}</Chip>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {DIFF.map((o) => (
                    <Chip key={o.v} color="butter" active={diff === o.v} onClick={() => saveFb({ difficulty: diff === o.v ? undefined : o.v })} testId={`chip-diff-${o.v}-${id}`}>{o.l}</Chip>
                  ))}
                </div>
                <textarea
                  data-testid={`input-note-${id}`}
                  value={note}
                  onChange={(e) => saveFb({ note: e.target.value })}
                  rows={2}
                  placeholder="Un petit mot pour toi-même…"
                  className={inputCls}
                />
                <p className="text-[13px] italic text-muted-foreground">Enregistré à chaque touche.</p>
                <Btn tone="tomato" onClick={closeFb} data-testid={`button-send-${id}`} className="w-full">C’est noté</Btn>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {hasFeedback && !fbOpen && (
          <p className="mt-1 text-[13px] italic text-muted-foreground">Ressenti noté — merci.</p>
        )}
      </div>
    </motion.article>
  );
}
