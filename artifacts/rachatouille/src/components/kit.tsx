import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

type Tone = 'plum' | 'tomato' | 'sage' | 'butter' | 'ghost' | 'paper';
const tones: Record<Tone, string> = {
  plum: 'bg-primary text-primary-foreground shadow-[0_3px_0_hsl(268_33%_22%)]',
  tomato: 'bg-accent text-accent-foreground shadow-[0_3px_0_hsl(354_62%_46%)]',
  sage: 'bg-secondary text-secondary-foreground shadow-[0_3px_0_hsl(160_34%_68%)]',
  butter: 'bg-[hsl(48_92%_80%)] text-[hsl(30_50%_24%)] shadow-[0_3px_0_hsl(40_70%_60%)]',
  paper: 'bg-card text-foreground border border-border shadow-[0_3px_0_hsl(30_35%_84%)]',
  ghost: 'bg-transparent text-primary',
};

export function Btn({
  tone = 'plum',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      {...rest}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 font-display text-[15px] font-medium transition-transform active:translate-y-[2px] active:shadow-none disabled:opacity-45 disabled:pointer-events-none',
        tones[tone],
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Chip({
  active,
  onClick,
  children,
  testId,
  color = 'plum',
  className,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  testId?: string;
  color?: 'plum' | 'tomato' | 'sage' | 'butter';
  className?: string;
}) {
  const on = {
    plum: 'bg-primary text-primary-foreground border-primary',
    tomato: 'bg-accent text-accent-foreground border-accent',
    sage: 'bg-[hsl(160_38%_48%)] text-[hsl(40_70%_98%)] border-[hsl(160_38%_48%)]',
    butter: 'bg-[hsl(48_92%_66%)] text-[hsl(30_50%_20%)] border-[hsl(48_92%_60%)]',
  }[color];
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      data-testid={testId}
      onClick={onClick}
      className={cn(
        'min-h-10 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[15px] transition-colors',
        className,
        active ? on : 'border-border bg-card/70 text-foreground/80',
      )}
    >
      {children}
    </motion.button>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-accent', className)}>
      {children}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-display text-[13px] font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export const inputCls =
  'w-full rounded-2xl border border-input bg-[hsl(40_70%_99%)] px-4 py-3 text-base text-foreground placeholder:text-muted-foreground/70 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

/** Bottom sheet with a little gingham handle. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[hsl(268_30%_18%/0.35)] backdrop-blur-[2px]" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-label={title}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => {
              if (i.offset.y > 120) onClose();
            }}
            className="relative max-h-[88dvh] w-full max-w-lg overflow-hidden rounded-t-[28px] bg-card shadow-2xl"
          >
            <div className="flex justify-center pt-2.5">
              <div className="gingham h-1.5 w-12 rounded-full" />
            </div>
            <div className="flex items-center justify-between px-5 pb-2 pt-3">
              <h2 className="font-display text-xl font-medium text-primary">{title}</h2>
              <button data-testid="button-close-sheet" onClick={onClose} aria-label="Fermer" className="grid h-10 w-10 place-items-center rounded-full bg-muted text-muted-foreground">
                <X size={18} />
              </button>
            </div>
            <div className="max-h-[calc(88dvh-70px)] overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+24px)]">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Two-tap confirm for small destructive actions. */
export function ConfirmTap({
  onConfirm,
  children,
  testId,
  label = 'Sûre ?',
}: {
  onConfirm: () => void;
  children: ReactNode;
  testId?: string;
  label?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 2500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      className={cn(
        'inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-[14px] transition-colors',
        armed ? 'bg-destructive text-destructive-foreground' : 'text-muted-foreground hover:bg-muted',
      )}
    >
      {armed ? label : children}
    </button>
  );
}

export function PageTitle({ eyebrow, title, sub, right }: { eyebrow: string; title: string; sub?: string; right?: ReactNode }) {
  return (
    <header className="pt-safe px-5 pb-4">
      <div className="flex items-start justify-between gap-3 pt-3">
        <div>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="mt-1 font-display text-[34px] font-medium leading-[1.05] text-primary">{title}</h1>
          {sub && <p className="mt-2 max-w-[34ch] text-[16px] italic text-muted-foreground">{sub}</p>}
        </div>
        {right}
      </div>
    </header>
  );
}

export function EmptyState({ title, text, art }: { title: string; text: string; art?: ReactNode }) {
  return (
    <div className="stitch rounded-3xl bg-card/70 px-6 py-8 text-center">
      <div className="mx-auto mb-3 flex justify-center">{art}</div>
      <div className="font-display text-lg text-primary">{title}</div>
      <p className="mx-auto mt-1 max-w-[30ch] text-[15px] italic text-muted-foreground">{text}</p>
    </div>
  );
}
