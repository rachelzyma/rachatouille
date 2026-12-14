import { Link, useLocation } from 'wouter';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { IconBeret, IconChaise, IconEiffel, IconMacaron } from './illustrations';

const TABS = [
  { href: '/', label: 'Les Petits Plaisirs', short: 'Petits Plaisirs', Icon: IconEiffel, id: 'plaisirs' },
  { href: '/desserts', label: 'La Carte des Desserts', short: 'Desserts', Icon: IconMacaron, id: 'desserts' },
  { href: '/carnet', label: 'Mon Carnet', short: 'Mon Carnet', Icon: IconBeret, id: 'carnet' },
  { href: '/addition', label: 'L’Addition', short: 'L’Addition', Icon: IconChaise, id: 'addition' },
];

export default function TabBar() {
  const [loc] = useLocation();
  return createPortal(
    <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(env(safe-area-inset-bottom),10px)]">
      <div className="flex w-full max-w-lg items-stretch justify-between rounded-[26px] border border-[hsl(30_35%_84%)] bg-[hsl(40_70%_98%/0.88)] p-1.5 shadow-[0_12px_30px_-14px_hsl(268_30%_25%/0.45)] backdrop-blur-md">
        {TABS.map(({ href, label, short, Icon, id }) => {
          const active = href === '/' ? loc === '/' : loc.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              data-testid={`link-tab-${id}`}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-[20px] py-2 ${active ? 'text-primary' : 'text-muted-foreground'}`}
            >
              {active && (
                <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-[20px] bg-[hsl(354_82%_95%)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
              )}
              <span className="relative"><Icon active={active} /></span>
              <span className="relative font-display text-[11px] leading-tight">{short}</span>
            </Link>
          );
        })}
      </div>
    </nav>,
    document.body,
  );
}
