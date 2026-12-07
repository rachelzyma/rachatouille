import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Download, FileUp, NotebookPen, Pencil, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { useAppState, actions } from '@/lib/store';
import { activePlan } from '@/lib/daily';
import { diffDays, formatLongFr, toDateKey } from '@/lib/dates';
import {
  buildMarkdownSummary,
  countRecords,
  downloadFile,
  exportBackupFile,
  exportPlanFile,
  exportWeeklyRecordFile,
  parseImportFile,
  type ImportParseResult,
} from '@/lib/importExport';
import type { Interest, VocabItem, VocabKind, VocabStatus, Workload } from '@/lib/types';
import { REVIEW_QUESTIONS, WORKLOAD_LABEL } from '@/lib/review';
import { filterVocab, guessKind } from '@/lib/search';
import { toast } from '@/hooks/use-toast';
import { Btn, Chip, ConfirmTap, EmptyState, Eyebrow, Field, PageTitle, Sheet, inputCls } from '@/components/kit';
import { Flower, TourEiffel } from '@/components/illustrations';
import { cn } from '@/lib/utils';

type Tab = 'garde' | 'envies' | 'notes' | 'donnees';
const STATUS: { v: VocabStatus; l: string; c: string }[] = [
  { v: 'a_pratiquer', l: 'À pratiquer', c: 'bg-[hsl(48_92%_84%)] text-[hsl(30_55%_26%)]' },
  { v: 'utilise', l: 'Utilisé', c: 'bg-[hsl(354_82%_92%)] text-[hsl(354_57%_40%)]' },
  { v: 'maitrise', l: 'Maîtrisé', c: 'bg-[hsl(160_46%_84%)] text-[hsl(160_39%_26%)]' },
];
const KINDS: { v: VocabKind; l: string }[] = [
  { v: 'mot', l: 'Mot' },
  { v: 'expression', l: 'Expression' },
  { v: 'tournure', l: 'Tournure' },
  { v: 'phrase', l: 'Phrase' },
];
const kindLabel = (k: VocabKind) => KINDS.find((x) => x.v === k)?.l ?? k;
const shortDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '');
const emptyVocab = { term: '', meaning: '', example: '', source: '', status: 'a_pratiquer' as VocabStatus, kind: null as VocabKind | null };

function GardeManger() {
  const { state } = useAppState();
  const [filter, setFilter] = useState<VocabStatus | null>(null);
  const [kind, setKind] = useState<VocabKind | null>(null);
  const [query, setQuery] = useState('');
  const [edit, setEdit] = useState<VocabItem | null>(null);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(emptyVocab);
  const list = filterVocab(state.vocab, { status: filter, kind, query }).slice().reverse();

  const startAdd = () => {
    setEdit(null);
    setF(emptyVocab);
    setOpen(true);
  };
  const startEdit = (v: VocabItem) => {
    setEdit(v);
    setF({ term: v.term, meaning: v.meaning ?? '', example: v.example ?? '', source: v.source ?? '', status: v.status, kind: v.kind ?? null });
    setOpen(true);
  };
  const save = () => {
    if (!f.term.trim()) return;
    const clean = {
      term: f.term.trim(),
      meaning: f.meaning.trim() || undefined,
      example: f.example.trim() || undefined,
      source: f.source.trim() || undefined,
      status: f.status,
      kind: f.kind ?? undefined,
    };
    if (edit) actions.updateVocab(edit.id, clean);
    else actions.addVocab(clean);
    setOpen(false);
  };
  const cycle = (v: VocabItem) => {
    const i = STATUS.findIndex((s) => s.v === v.status);
    actions.updateVocab(v.id, { status: STATUS[(i + 1) % 3].v });
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] italic text-muted-foreground">Les mots que tu gardes reviennent en « mot du jour ».</p>
        <Btn tone="tomato" onClick={startAdd} data-testid="button-add-vocab" className="shrink-0 px-4"><Plus size={16} /> Mot</Btn>
      </div>
      <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
        <Chip active={!filter} onClick={() => setFilter(null)} testId="chip-vocab-all">Tous · {state.vocab.length}</Chip>
        {STATUS.map((s) => (
          <Chip key={s.v} active={filter === s.v} onClick={() => setFilter(filter === s.v ? null : s.v)} testId={`chip-vocab-${s.v}`}>
            {s.l} · {state.vocab.filter((v) => v.status === s.v).length}
          </Chip>
        ))}
      </div>
      {state.vocab.length > 0 && (
        <>
          <label className="mt-3 flex min-h-11 items-center gap-2 rounded-full border border-card-border bg-card px-4">
            <Search size={16} className="shrink-0 text-muted-foreground" />
            <input data-testid="input-vocab-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chercher un mot, un sens, une source…" className="min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-muted-foreground/70" />
            {query && <button aria-label="Effacer" onClick={() => setQuery('')} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground"><X size={14} /></button>}
          </label>
          <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
            {KINDS.map((k) => (
              <Chip key={k.v} active={kind === k.v} onClick={() => setKind(kind === k.v ? null : k.v)} testId={`chip-vocab-kind-${k.v}`}>{k.l}</Chip>
            ))}
          </div>
        </>
      )}
      <div className="mt-4 space-y-3">
        {state.vocab.length === 0 && <EmptyState art={<TourEiffel size={56} />} title="Le garde-manger attend" text="Une expression entendue dans un podcast ? Mets-la en bocal ici." />}
        {state.vocab.length > 0 && list.length === 0 && <EmptyState art={<Flower size={40} />} title="Rien dans ce bocal" text="Essaie un autre mot ou retire un filtre." />}
        <AnimatePresence initial={false}>
          {list.map((v) => {
            const st = STATUS.find((s) => s.v === v.status) ?? STATUS[0];
            return (
              <motion.div key={v.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -40 }} data-testid={`card-vocab-${v.id}`} className="rounded-3xl border border-card-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display text-[21px] leading-tight text-primary">{v.term}</div>
                    {v.meaning && <div className="mt-0.5 text-[16px] text-foreground/85">{v.meaning}</div>}
                  </div>
                  <button data-testid={`button-vocab-status-${v.id}`} onClick={() => cycle(v)} className={cn('shrink-0 rounded-full px-3 py-1 font-display text-[12px]', st.c)}>{st.l}</button>
                </div>
                {v.example && <p className="mt-2 border-l-2 border-accent/60 pl-3 text-[15px] italic text-foreground/75">« {v.example} »</p>}
                {(v.source || v.notes) && (
                  <p className="mt-2 text-[13px] text-muted-foreground">{[v.source && `Source : ${v.source}`, v.notes].filter(Boolean).join(' · ')}</p>
                )}
                <div className="mt-2 flex items-center justify-between gap-1">
                  <span className="text-[12px] text-muted-foreground" data-testid={`text-vocab-meta-${v.id}`}>
                    {kindLabel(v.kind ?? guessKind(v.term))} · gardé le {shortDate(v.createdAt)}
                  </span>
                  <span className="flex gap-1">
                  <button data-testid={`button-vocab-edit-${v.id}`} onClick={() => startEdit(v)} className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-[14px] text-muted-foreground hover:bg-muted"><Pencil size={14} /> Modifier</button>
                  <ConfirmTap onConfirm={() => actions.removeVocab(v.id)} testId={`button-vocab-remove-${v.id}`}><Trash2 size={15} /></ConfirmTap>
                  </span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={edit ? 'Modifier le mot' : 'Mettre en bocal'}>
        <div className="space-y-4">
          <Field label="Mot ou expression"><input data-testid="input-vocab-term" className={inputCls} value={f.term} onChange={(e) => setF({ ...f, term: e.target.value })} placeholder="avoir le cafard" /></Field>
          <Field label="Type">
            <div className="flex flex-wrap gap-2">
              {KINDS.map((k) => <Chip key={k.v} active={f.kind === k.v} onClick={() => setF({ ...f, kind: f.kind === k.v ? null : k.v })} testId={`chip-form-kind-${k.v}`}>{k.l}</Chip>)}
            </div>
          </Field>
          <Field label="Sens"><input data-testid="input-vocab-meaning" className={inputCls} value={f.meaning} onChange={(e) => setF({ ...f, meaning: e.target.value })} /></Field>
          <Field label="Exemple"><textarea data-testid="input-vocab-example" rows={2} className={inputCls} value={f.example} onChange={(e) => setF({ ...f, example: e.target.value })} /></Field>
          <Field label="Source"><input data-testid="input-vocab-source" className={inputCls} value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} placeholder="Les Pieds sur terre" /></Field>
          <Field label="Où j’en suis">
            <div className="flex flex-wrap gap-2">
              {STATUS.map((s) => <Chip key={s.v} active={f.status === s.v} onClick={() => setF({ ...f, status: s.v })} testId={`chip-form-status-${s.v}`}>{s.l}</Chip>)}
            </div>
          </Field>
          <Btn tone="plum" className="w-full" onClick={save} disabled={!f.term.trim()} data-testid="button-save-vocab">{edit ? 'Enregistrer' : 'Garder ce mot'}</Btn>
        </div>
      </Sheet>
    </div>
  );
}

function InterestTag({ i }: { i: Interest }) {
  const [editing, setEditing] = useState(false);
  const [t, setT] = useState(i.text);
  if (editing)
    return (
      <form
        className="inline-flex items-center gap-1 rounded-full bg-card py-1 pl-3 pr-1"
        onSubmit={(e) => { e.preventDefault(); if (t.trim()) actions.updateInterest(i.id, t.trim()); setEditing(false); }}
      >
        <input autoFocus data-testid={`input-edit-interest-${i.id}`} value={t} onChange={(e) => setT(e.target.value)} onBlur={() => setEditing(false)} className="w-40 bg-transparent outline-none" />
        <button type="submit" onMouseDown={(e) => e.preventDefault()} aria-label="Enregistrer" data-testid={`button-save-interest-${i.id}`} className="grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground"><Check size={13} /></button>
      </form>
    );
  return (
    <span data-testid={`tag-interest-${i.id}`} className="inline-flex items-center gap-1 rounded-full bg-card/85 py-1.5 pl-3.5 pr-1.5 text-[15px]">
      <button onClick={() => { setT(i.text); setEditing(true); }} data-testid={`button-edit-interest-${i.id}`} className="text-left">{i.text}</button>
      <button aria-label="Retirer" data-testid={`button-remove-interest-${i.id}`} onClick={() => actions.removeInterest(i.id)} className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-muted"><X size={13} /></button>
    </span>
  );
}

function Envies() {
  const { state } = useAppState();
  const [like, setLike] = useState('');
  const [avoid, setAvoid] = useState('');
  const col = (kind: 'interet' | 'a_eviter', val: string, set: (s: string) => void, title: string, tint: string, ph: string) => (
    <section className="rounded-3xl p-4" style={{ background: tint }}>
      <div className="font-display text-[18px] text-primary">{title}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        {state.interests.filter((i) => i.kind === kind).map((i) => <InterestTag key={i.id} i={i} />)}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (val.trim()) { actions.addInterest(val.trim(), kind); set(''); } }}>
        <input data-testid={`input-${kind}`} className={inputCls} value={val} onChange={(e) => set(e.target.value)} placeholder={ph} />
        <button type="submit" aria-label="Ajouter" data-testid={`button-add-${kind}`} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Plus size={18} /></button>
      </form>
    </section>
  );
  return (
    <div className="space-y-4">
      <p className="text-[15px] italic text-muted-foreground">Touche une étiquette pour la modifier. Tout ceci part dans le bilan pour ChatGPT.</p>
      {col('interet', like, setLike, 'Ce qui me fait envie', 'hsl(160 46% 89%)', 'urbanisme, cinéma, gastronomie…')}
      {col('a_eviter', avoid, setAvoid, 'Plutôt pas, merci', 'hsl(354 82% 95%)', 'faits divers sordides…')}
    </div>
  );
}

function Notes() {
  const { state } = useAppState();
  const [t, setT] = useState('');
  return (
    <div>
      <div className="rounded-3xl border border-card-border bg-card p-4">
        <textarea data-testid="input-note" rows={3} className={inputCls} value={t} onChange={(e) => setT(e.target.value)} placeholder="Une pensée, une envie pour la semaine prochaine…" />
        <Btn tone="plum" className="mt-3 w-full" disabled={!t.trim()} onClick={() => { actions.addNote(t.trim()); setT(''); }} data-testid="button-add-note">Noter</Btn>
      </div>
      <div className="mt-4 space-y-3">
        {state.notes.length === 0 && <EmptyState art={<Flower size={40} />} title="Page blanche" text="Les notes libres voyagent aussi dans le bilan pour ChatGPT." />}
        {state.notes.map((n) => (
          <div key={n.id} data-testid={`card-note-${n.id}`} className="rounded-3xl bg-[hsl(48_92%_90%)] p-4">
            <p className="whitespace-pre-wrap text-[16px]">{n.text}</p>
            <div className="mt-2 flex items-center justify-between text-[13px] text-muted-foreground">
              <span>{new Date(n.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span>
              <ConfirmTap onConfirm={() => actions.removeNote(n.id)} testId={`button-remove-note-${n.id}`}><Trash2 size={14} /></ConfirmTap>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** "Dernière sauvegarde aujourd’hui / hier / il y a 12 jours". */
function backupAgeLabel(iso?: string): string {
  if (!iso) return 'Jamais sauvegardé — pense à le faire';
  const n = diffDays(toDateKey(), toDateKey(new Date(iso)));
  if (n <= 0) return 'Dernière sauvegarde aujourd’hui';
  if (n === 1) return 'Dernière sauvegarde hier';
  return `Dernière sauvegarde il y a ${n} jours`;
}

function BilanForm({ planId, onDone }: { planId: string; onDone: () => void }) {
  const { state } = useAppState();
  const review = state.reviews?.[planId];
  const answered = REVIEW_QUESTIONS.filter((q) => review?.answers?.[q.id]?.trim()).length;
  return (
    <div className="space-y-4" data-testid="form-bilan">
      <p className="text-[15px] leading-relaxed text-muted-foreground">
        Réponds à ce qui te parle, en quelques mots. Tout s’enregistre au fur et à mesure et part dans le bilan pour ChatGPT. Ce que tu as fait ou passé est déjà compté automatiquement.
      </p>
      {REVIEW_QUESTIONS.map((q) => (
        <Field key={q.id} label={q.label}>
          <textarea
            data-testid={`input-review-${q.id}`}
            rows={2}
            className={inputCls}
            placeholder={q.placeholder}
            value={review?.answers?.[q.id] ?? ''}
            onChange={(e) => actions.saveReview(planId, { answers: { [q.id]: e.target.value } })}
          />
        </Field>
      ))}
      <Field label="La semaine prochaine, je veux une charge…">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(WORKLOAD_LABEL) as Workload[]).map((w) => (
            <Chip key={w} active={review?.workload === w} onClick={() => actions.saveReview(planId, { workload: w })} testId={`chip-workload-${w}`}>{WORKLOAD_LABEL[w]}</Chip>
          ))}
        </div>
      </Field>
      <p className="text-[13px] italic text-muted-foreground" data-testid="text-review-progress">{answered}/{REVIEW_QUESTIONS.length} réponses enregistrées</p>
      <Btn tone="plum" className="w-full" onClick={onDone} data-testid="button-bilan-to-summary">Voir le bilan pour ChatGPT</Btn>
    </div>
  );
}

function Donnees() {
  const { state } = useAppState();
  const plan = activePlan(state);
  const fileRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ImportParseResult | null>(null);
  const [mdOpen, setMdOpen] = useState(false);
  const [bilanOpen, setBilanOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const backupNow = () => {
    exportBackupFile(state);
    actions.recordBackup();
  };
  const backupAge = backupAgeLabel(state.settings.lastBackupAt);
  const backupStale = !state.settings.lastBackupAt || diffDays(toDateKey(), toDateKey(new Date(state.settings.lastBackupAt))) >= 7;
  const review = plan ? state.reviews?.[plan.planId] : undefined;
  const reviewCount = REVIEW_QUESTIONS.filter((q) => review?.answers?.[q.id]?.trim()).length;
  const counts = countRecords(state);
  const md = mdOpen ? buildMarkdownSummary(state) : '';

  const onFile = async (file?: File) => {
    if (!file) return;
    const text = await file.text();
    const parsed = parseImportFile(text, state);
    if (parsed.ok && parsed.preview.kind === 'plan') setStartDate(parsed.preview.suggestedStart);
    setResult(parsed);
    if (fileRef.current) fileRef.current.value = '';
  };
  const confirmImport = () => {
    if (!result || !result.ok) return;
    if (result.preview.kind === 'plan') actions.importPlan(result.preview.plan, result.preview.needsStartDate && startDate ? startDate : undefined);
    else actions.restoreBackup(result.preview.state);
    toast({ title: 'C’est servi !', description: result.preview.kind === 'plan' ? 'Le plan est importé et actif.' : 'Sauvegarde restaurée.' });
    setResult(null);
  };
  const copyMd = async () => {
    try {
      await navigator.clipboard.writeText(md);
      toast({ title: 'Copié', description: 'Colle-le dans ta conversation ChatGPT.' });
    } catch {
      toast({ title: 'Copie impossible', description: 'Utilise plutôt le téléchargement.' });
    }
  };

  const row = (icon: React.ReactNode, title: string, text: string, onClick: () => void, testId: string, disabled = false) => (
    <button data-testid={testId} disabled={disabled} onClick={onClick} className="flex w-full items-center gap-4 rounded-3xl border border-card-border bg-card p-4 text-left active:scale-[0.99] disabled:opacity-50">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[hsl(354_82%_95%)] text-accent">{icon}</span>
      <span>
        <span className="block font-display text-[17px] text-primary">{title}</span>
        <span className="block text-[14px] text-muted-foreground">{text}</span>
      </span>
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="gingham rounded-3xl p-[6px]">
        <div className="rounded-[20px] bg-card p-4">
          <Eyebrow>Chez toi, seulement</Eyebrow>
          <p className="mt-1 text-[15px] leading-relaxed">Tout vit sur ce téléphone, dans ce navigateur. Rien n’est envoyé ailleurs. Garde une sauvegarde de temps en temps — si le téléphone se perd, le carnet aussi.</p>
          <p className="mt-2 text-[13px] text-muted-foreground">{counts.plans} plan · {counts.activities} activités · {counts.vocab} mots · {counts.notes} notes · {counts.studyDays} jours d’étude</p>
        </div>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" data-testid="input-import-file" onChange={(e) => onFile(e.target.files?.[0])} />
      {row(<FileUp size={20} />, 'Importer un plan JSON', 'Nouveau plan de la semaine, ou une sauvegarde', () => fileRef.current?.click(), 'button-import')}
      {row(<Download size={20} />, 'Exporter le suivi de cette semaine', plan ? 'Avancement, temps passé, retours, bilan et apprentissages de la semaine' : 'Aucun plan actif', () => plan && exportWeeklyRecordFile(state, plan), 'button-export-weekly', !plan)}
      {row(<Download size={20} />, 'Sauvegarde complète (tout mon historique)', backupAge, backupNow, 'button-export-backup')}
      {row(<Download size={20} />, 'Exporter le plan JSON', plan ? 'Le programme et les activités prévus — sans ton avancement' : 'Aucun plan actif', () => plan && exportPlanFile(plan), 'button-export-plan', !plan)}
      <div className="pt-2"><Eyebrow>Le dimanche soir</Eyebrow></div>
      {row(<NotebookPen size={20} />, 'Mon bilan de la semaine', plan ? (reviewCount ? `${reviewCount}/${REVIEW_QUESTIONS.length} réponses · à compléter quand tu veux` : 'Quelques questions pour préparer la suite') : 'Aucun plan actif', () => setBilanOpen(true), 'button-open-bilan', !plan)}
      {row(<Copy size={20} />, 'Bilan pour ChatGPT', 'Tout ce qu’il faut pour le plan suivant, en Markdown', () => setMdOpen(true), 'button-summary')}
      <p className="px-2 text-[13px] italic leading-relaxed text-muted-foreground">Copie le bilan dans ta conversation ChatGPT, récupère le fichier JSON du plan suivant, puis importe-le ici.</p>

      {state.plans.length > 1 && (
        <div className="rounded-3xl border border-card-border bg-card p-4">
          <Eyebrow>Plan actif</Eyebrow>
          <div className="mt-2 space-y-2">
            {state.plans.map((p) => (
              <Chip key={p.planId} active={p.planId === plan?.planId} onClick={() => actions.setActivePlan(p.planId)} testId={`chip-plan-${p.planId}`}>{p.title}</Chip>
            ))}
          </div>
        </div>
      )}

      <button data-testid="button-open-reset" onClick={() => setResetOpen(true)} className="mx-auto mt-4 flex min-h-10 items-center gap-1.5 text-[14px] text-muted-foreground">
        <RotateCcw size={14} /> Tout remettre à zéro
      </button>

      <Sheet open={!!result} onClose={() => setResult(null)} title={result?.ok ? 'Aperçu avant import' : 'Ce fichier coince'}>
        {result && !result.ok && (
          <div>
            <p className="text-[15px] text-muted-foreground">Rien n’a été modifié. Voici ce qui ne va pas :</p>
            <ul className="mt-3 space-y-1.5">
              {result.errors.slice(0, 12).map((e, i) => <li key={i} className="rounded-2xl bg-[hsl(354_82%_96%)] px-3 py-2 text-[15px] text-[hsl(354_57%_36%)]">{e}</li>)}
            </ul>
            {result.errors.length > 12 && <p className="mt-2 text-[14px] italic text-muted-foreground">… et {result.errors.length - 12} autres.</p>}
            <Btn tone="paper" className="mt-4 w-full" onClick={() => setResult(null)} data-testid="button-import-close">D’accord</Btn>
          </div>
        )}
        {result?.ok && result.preview.kind === 'plan' && (
          <div>
            <div className="rounded-3xl bg-[hsl(160_46%_89%)] p-4">
              <div className="font-display text-[19px] text-primary">{result.preview.title}</div>
              <p className="mt-1 text-[15px]">{result.preview.dayCount} jours · {result.preview.activityCount} activités{result.preview.bonusCount ? ` · ${result.preview.bonusCount} nouveaux desserts` : ''}{result.preview.vocabCount ? ` · ${result.preview.vocabCount} expressions du Garde-Manger` : ''}</p>
              {!result.preview.needsStartDate && <p className="text-[14px] italic text-muted-foreground">{result.preview.dateRangeLabel}</p>}
              {result.preview.hasSnapshot && <p className="mt-1 text-[14px]">+ le point de ChatGPT sur ton oral (tes priorités du moment)</p>}
            </div>
            {result.preview.needsStartDate && (
              <label className="mt-3 block">
                <span className="font-display text-[15px] text-primary">Ce plan n’a pas de dates. Premier jour :</span>
                <input type="date" data-testid="input-import-start" className={cn(inputCls, 'mt-1.5')} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                {startDate && <span className="mt-1 block text-[13px] italic text-muted-foreground">Du {formatLongFr(startDate)}, sur {result.preview.dayCount} jours.</span>}
              </label>
            )}
            <p className="mt-3 text-[15px] leading-relaxed">
              {result.preview.replacesExisting
                ? 'Ce plan existe déjà : il remplacera cette semaine, sans créer de doublons. Ta progression est conservée pour les activités qui existent toujours.'
                : 'Un nouveau plan sera ajouté et deviendra ton plan actif.'}
            </p>
            <Btn tone="tomato" className="mt-4 w-full" onClick={confirmImport} disabled={result.preview.needsStartDate && !startDate} data-testid="button-import-confirm">{result.preview.replacesExisting ? 'Remplacer la semaine' : 'Importer'}</Btn>
          </div>
        )}
        {result?.ok && result.preview.kind === 'backup' && (
          <div>
            <div className="rounded-3xl bg-[hsl(48_92%_88%)] p-4">
              <div className="font-display text-[19px] text-primary">Sauvegarde complète</div>
              {result.preview.exportedAt && <p className="text-[14px] italic text-muted-foreground">du {new Date(result.preview.exportedAt).toLocaleString('fr-FR')}</p>}
              <p className="mt-1 text-[15px]">
                {result.preview.counts.plans} plans · {result.preview.counts.activities} activités · {result.preview.counts.vocab} mots · {result.preview.counts.notes} notes · {result.preview.counts.bonus} desserts · {result.preview.counts.studyDays} jours d’étude{result.preview.counts.reviews ? ` · ${result.preview.counts.reviews} bilan${result.preview.counts.reviews > 1 ? 's' : ''}` : ''}{result.preview.counts.assessments ? ` · ${result.preview.counts.assessments} point${result.preview.counts.assessments > 1 ? 's' : ''} sur l’oral` : ''}
              </p>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed">Restaurer remplace <strong>tout</strong> le carnet actuel par cette sauvegarde. Exporte d’abord si tu veux garder l’état présent.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Btn tone="paper" onClick={backupNow} data-testid="button-backup-before-restore">Exporter d’abord</Btn>
              <Btn tone="tomato" onClick={confirmImport} data-testid="button-restore-confirm">Restaurer</Btn>
            </div>
          </div>
        )}
      </Sheet>

      <Sheet open={bilanOpen} onClose={() => setBilanOpen(false)} title="Mon bilan de la semaine">
        {plan && <BilanForm planId={plan.planId} onDone={() => { setBilanOpen(false); setMdOpen(true); }} />}
      </Sheet>

      <Sheet open={mdOpen} onClose={() => setMdOpen(false)} title="Bilan pour ChatGPT">
        {backupStale && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-[hsl(48_92%_88%)] px-4 py-3" data-testid="banner-backup-reminder">
            <span className="text-[14px] leading-snug">{state.settings.lastBackupAt ? `${backupAge}.` : 'Pas encore de sauvegarde.'} Profites-en pour en faire une.</span>
            <Btn tone="paper" onClick={backupNow} className="shrink-0 px-4" data-testid="button-backup-with-summary"><Download size={15} /> Sauver</Btn>
          </div>
        )}
        <pre className="max-h-[44dvh] overflow-auto whitespace-pre-wrap rounded-2xl bg-muted/70 p-4 font-sans text-[14px] leading-relaxed" data-testid="text-summary">{md}</pre>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Btn tone="plum" onClick={copyMd} data-testid="button-copy-summary"><Copy size={16} /> Copier</Btn>
          <Btn tone="paper" onClick={() => downloadFile(`rachatouille-bilan-${toDateKey()}.md`, md, 'text/markdown')} data-testid="button-download-summary"><Download size={16} /> Télécharger</Btn>
        </div>
      </Sheet>

      <Sheet open={resetOpen} onClose={() => setResetOpen(false)} title="Repartir de zéro ?">
        <p className="text-[15px] leading-relaxed">Cela efface ta progression, tes mots, tes notes et tes desserts, puis remet le plan d’exemple. C’est irréversible — exporte une sauvegarde avant, au cas où.</p>
        <Btn tone="plum" className="mt-4 w-full" onClick={backupNow} data-testid="button-export-before-reset"><Download size={16} /> Exporter d’abord</Btn>
        <div className="mt-3 flex justify-center">
          <ConfirmTap testId="button-reset-confirm" label="Oui, tout effacer" onConfirm={() => { actions.resetAll(); setResetOpen(false); toast({ title: 'Carnet tout neuf' }); }}>
            <Trash2 size={15} /> Tout effacer
          </ConfirmTap>
        </div>
      </Sheet>
    </div>
  );
}

const TABS: { id: Tab; l: string }[] = [
  { id: 'garde', l: 'Garde-Manger' },
  { id: 'envies', l: 'Envies' },
  { id: 'notes', l: 'Notes' },
  { id: 'donnees', l: 'Mes données' },
];

export default function Carnet() {
  const [tab, setTab] = useState<Tab>('garde');
  return (
    <div>
      <PageTitle eyebrow="Rien que pour moi" title="Mon Carnet" sub="Mots en bocal, envies, pensées — et les clés de la maison." />
      <div className="px-5">
        <div className="flex gap-1 rounded-full border border-card-border bg-card p-1 shadow-[0_6px_18px_-12px_hsl(268_30%_30%/0.35)]">
          {TABS.map((t) => (
            <button key={t.id} data-testid={`tab-carnet-${t.id}`} onClick={() => setTab(t.id)} className={cn('relative min-h-10 flex-auto rounded-full px-2 font-display text-[14px] whitespace-nowrap', tab === t.id ? 'text-primary-foreground' : 'text-muted-foreground')}>
              {tab === t.id && <motion.span layoutId="carnet-pill" className="absolute inset-0 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <span className="relative">{t.l}</span>
            </button>
          ))}
        </div>
      </div>
      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="px-5 pt-4">
        {tab === 'garde' && <GardeManger />}
        {tab === 'envies' && <Envies />}
        {tab === 'notes' && <Notes />}
        {tab === 'donnees' && <Donnees />}
      </motion.div>
    </div>
  );
}
