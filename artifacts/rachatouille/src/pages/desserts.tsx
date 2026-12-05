import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, ExternalLink, Plus, Search, Trash2, X } from 'lucide-react';
import { useAppState, actions } from '@/lib/store';
import { Btn, Chip, ConfirmTap, EmptyState, Field, PageTitle, Sheet, inputCls } from '@/components/kit';
import { IconMacaron } from '@/components/illustrations';
import { cn } from '@/lib/utils';
import { filterBonus, groupByTopic, LENGTH_LABEL, type LengthBucket } from '@/lib/search';

const FORMATS = ['vidéo', 'podcast', 'article', 'catalogue'];
const FORMAT_TINT: Record<string, string> = {
  vidéo: 'bg-[hsl(354_82%_94%)] text-[hsl(354_57%_42%)]',
  podcast: 'bg-[hsl(202_57%_90%)] text-[hsl(202_52%_32%)]',
  article: 'bg-[hsl(160_44%_88%)] text-[hsl(160_39%_28%)]',
  catalogue: 'bg-[hsl(48_90%_86%)] text-[hsl(30_55%_30%)]',
};
const SWATCH = ['hsl(354 82% 95%)', 'hsl(48 92% 88%)', 'hsl(160 46% 89%)', 'hsl(248 50% 92%)', 'hsl(202 57% 91%)', 'hsl(24 88% 92%)', 'hsl(282 40% 93%)', 'hsl(74 62% 89%)'];

export default function Desserts() {
  const { state } = useAppState();
  const [fmt, setFmt] = useState<string | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const [len, setLen] = useState<LengthBucket | null>(null);
  const [query, setQuery] = useState('');
  const [hideDone, setHideDone] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ title: '', url: '', topic: '', format: 'podcast', publisher: '', minutes: '', description: '' });

  const filtered = useMemo(() => filterBonus(state.bonus, { query, topic, format: fmt, length: len, hideDone }), [state.bonus, query, topic, fmt, len, hideDone]);
  const groups = useMemo(() => groupByTopic(filtered), [filtered]);
  const formats = useMemo(() => [...new Set([...FORMATS, ...state.bonus.map((b) => b.format)])], [state.bonus]);
  const topics = useMemo(() => [...new Set(state.bonus.map((b) => b.topic))], [state.bonus]);
  const anyFilter = !!(fmt || topic || len || query.trim() || hideDone);
  const clearFilters = () => { setFmt(null); setTopic(null); setLen(null); setQuery(''); setHideDone(false); };
  const doneN = state.bonus.filter((b) => b.done).length;

  const save = () => {
    if (!form.title.trim() || !form.url.trim()) return;
    let url = form.url.trim();
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    actions.addBonus({
      title: form.title.trim(),
      url,
      topic: form.topic.trim() || 'Divers',
      format: form.format,
      publisher: form.publisher.trim() || undefined,
      description: form.description.trim() || undefined,
      estimatedMinutes: form.minutes ? Number(form.minutes) : undefined,
    });
    setForm({ title: '', url: '', topic: '', format: 'podcast', publisher: '', minutes: '', description: '' });
    setAdding(false);
  };

  return (
    <div>
      <PageTitle
        eyebrow="Pour le temps libre"
        title="La Carte des Desserts"
        sub="Des douceurs en plus, jamais en retard. On pioche quand on a faim."
        right={
          <button data-testid="button-add-bonus" onClick={() => setAdding(true)} aria-label="Ajouter un lien" className="mt-4 grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground shadow-[0_3px_0_hsl(354_62%_46%)] active:translate-y-[2px] active:shadow-none">
            <Plus size={22} />
          </button>
        }
      />
      <div className="px-5">
        <label className="flex min-h-12 items-center gap-2 rounded-full border border-card-border bg-card px-4 shadow-[0_6px_18px_-14px_hsl(268_30%_30%/0.4)]">
          <Search size={17} className="shrink-0 text-muted-foreground" />
          <input
            data-testid="input-bonus-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Chercher un titre, une source, un thème…"
            className="min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-muted-foreground/70"
          />
          {query && (
            <button aria-label="Effacer" data-testid="button-clear-search" onClick={() => setQuery('')} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground"><X size={15} /></button>
          )}
        </label>

        <div className="mt-3 text-[12px] font-display uppercase tracking-[0.18em] text-muted-foreground">Thème</div>
        <div className="no-scrollbar -mx-5 mt-1.5 flex gap-2 overflow-x-auto px-5 pb-1">
          <Chip active={!topic} onClick={() => setTopic(null)} testId="chip-topic-all">Tous</Chip>
          {topics.map((t) => (
            <Chip key={t} active={topic === t} onClick={() => setTopic(topic === t ? null : t)} testId={`chip-topic-${t}`}>{t}</Chip>
          ))}
        </div>
        <div className="mt-2 text-[12px] font-display uppercase tracking-[0.18em] text-muted-foreground">Format · durée</div>
        <div className="no-scrollbar -mx-5 mt-1.5 flex gap-2 overflow-x-auto px-5 pb-1">
          <Chip active={!fmt} onClick={() => setFmt(null)} testId="chip-format-all">Tout</Chip>
          {formats.map((f) => (
            <Chip key={f} active={fmt === f} onClick={() => setFmt(fmt === f ? null : f)} testId={`chip-format-${f}`}>
              <span className="capitalize">{f}</span>
            </Chip>
          ))}
          <span className="mx-1 w-px shrink-0 self-stretch bg-border" />
          {(Object.keys(LENGTH_LABEL) as Array<keyof typeof LENGTH_LABEL>).map((k) => (
            <Chip key={k} active={len === k} onClick={() => setLen(len === k ? null : k)} testId={`chip-length-${k}`}>{LENGTH_LABEL[k]}</Chip>
          ))}
        </div>
        {state.bonus.length > 0 && (
          <div className="mt-2 flex items-center justify-between gap-2 text-[14px]">
            <span className="italic text-muted-foreground" data-testid="text-bonus-count">
              {anyFilter ? `${filtered.length} sur ${state.bonus.length}` : `${doneN} dégusté${doneN > 1 ? 's' : ''} sur ${state.bonus.length}`}
            </span>
            <span className="flex items-center gap-1">
              <button data-testid="button-hide-done" onClick={() => setHideDone((h) => !h)} className={cn('min-h-9 rounded-full px-3', hideDone ? 'bg-primary text-primary-foreground' : 'text-primary underline decoration-dotted underline-offset-4')}>
                Masquer les dégustés
              </button>
              {anyFilter && <button data-testid="button-clear-filters" onClick={clearFilters} className="min-h-9 px-2 text-accent">Effacer</button>}
            </span>
          </div>
        )}

        <div className="mt-5 space-y-8">
          {groups.length === 0 && state.bonus.length > 0 && (
            <EmptyState art={<span className="text-accent"><IconMacaron size={48} /></span>} title="Rien sur la carte pour ça" text="Essaie un autre mot, ou retire un filtre." />
          )}
          {state.bonus.length === 0 && (
            <EmptyState art={<span className="text-accent"><IconMacaron size={48} /></span>} title="La vitrine est vide" text="Ajoute un podcast, une vidéo ou un article qui te fait de l’œil." />
          )}
          {groups.map(([topic, items], gi) => (
            <section key={topic}>
              <div className="mb-3 flex items-baseline gap-3">
                <h2 className="font-display text-[22px] text-primary">{topic}</h2>
                <span className="flex-1 border-b border-dotted border-primary/30" />
                <span className="font-display text-[13px] text-muted-foreground">{items.length}</span>
              </div>
              <div className="space-y-3">
                {items.map((b, i) => (
                  <motion.div
                    key={b.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: gi * 0.05 + i * 0.05 }}
                    data-testid={`card-bonus-${b.id}`}
                    className={cn('relative rounded-3xl p-4 pl-5', b.done && 'opacity-70')}
                    style={{ background: SWATCH[(gi + i) % SWATCH.length] }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('rounded-full px-2.5 py-0.5 font-display text-[12px] capitalize', FORMAT_TINT[b.format] ?? 'bg-card text-foreground')}>{b.format}</span>
                      {b.estimatedMinutes ? <span className="text-[13px] text-foreground/60">{b.estimatedMinutes} min</span> : null}
                      {b.done && <span className="text-[13px] italic text-foreground/60">· dégusté</span>}
                    </div>
                    <h3 className={cn('mt-2 font-display text-[19px] leading-snug', b.done && 'line-through decoration-accent/60')}>{b.title}</h3>
                    {b.publisher && <div className="text-[14px] italic text-foreground/60">{b.publisher}</div>}
                    {b.description && <p className="mt-1.5 text-[15px] text-foreground/80">{b.description}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <a href={b.url} target="_blank" rel="noopener noreferrer" data-testid={`link-bonus-${b.id}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-4 font-display text-[14px] text-primary-foreground">
                        Ouvrir <ExternalLink size={14} />
                      </a>
                      <button
                        data-testid={`button-bonus-done-${b.id}`}
                        onClick={() => actions.toggleBonusDone(b.id)}
                        className={cn('inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 font-display text-[14px]', b.done ? 'bg-[hsl(160_40%_46%)] text-[hsl(40_70%_98%)]' : 'bg-card/80 text-primary')}
                      >
                        <Check size={15} /> {b.done ? 'Dégusté' : 'Terminé'}
                      </button>
                      <span className="ml-auto">
                        <ConfirmTap onConfirm={() => actions.removeBonus(b.id)} testId={`button-bonus-remove-${b.id}`} label="Retirer ?">
                          <Trash2 size={16} />
                        </ConfirmTap>
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Nouveau dessert">
        <div className="space-y-4">
          <Field label="Titre"><input data-testid="input-bonus-title" className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Affaires sensibles — épisode…" /></Field>
          <Field label="Lien"><input data-testid="input-bonus-url" type="url" inputMode="url" className={inputCls} value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://…" /></Field>
          <Field label="Thème">
            <input data-testid="input-bonus-topic" list="bonus-topics" className={inputCls} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="Société, histoire, cuisine…" />
            <datalist id="bonus-topics">{topics.map((t) => <option key={t} value={t} />)}</datalist>
          </Field>
          <Field label="Format">
            <div className="flex flex-wrap gap-2">
              {FORMATS.map((f) => <Chip key={f} active={form.format === f} onClick={() => setForm({ ...form, format: f })} testId={`chip-new-format-${f}`}><span className="capitalize">{f}</span></Chip>)}
            </div>
          </Field>
          <div className="grid grid-cols-[1fr_110px] gap-3">
            <Field label="Source"><input data-testid="input-bonus-publisher" className={inputCls} value={form.publisher} onChange={(e) => setForm({ ...form, publisher: e.target.value })} placeholder="France Inter" /></Field>
            <Field label="Minutes"><input data-testid="input-bonus-minutes" type="number" inputMode="numeric" className={inputCls} value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} /></Field>
          </div>
          <Field label="Pourquoi ça me tente"><textarea data-testid="input-bonus-description" rows={2} className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Btn tone="tomato" className="w-full" onClick={save} disabled={!form.title.trim() || !form.url.trim()} data-testid="button-save-bonus">Ajouter à la carte</Btn>
        </div>
      </Sheet>
    </div>
  );
}
