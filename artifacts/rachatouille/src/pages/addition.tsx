import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useAppState } from '@/lib/store';
import { streakLabel } from '@/lib/daily';
import { addDays, formatShortFr, fromDateKey, toDateKey } from '@/lib/dates';
import { computeProgress, formatMinutes, typeLabel } from '@/lib/progress';
import { Eyebrow, PageTitle } from '@/components/kit';
import { latestAssessments } from '@/lib/assessments';
import { Croissant, Flower } from '@/components/illustrations';
import { CroissantRow } from '@/components/welcome';

function Stat({ label, value, unit, tint, i }: { label: string; value: string | number; unit?: string; tint: string; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="rounded-3xl p-4" style={{ background: tint }}>
      <div className="font-display text-[12px] uppercase tracking-[0.14em] text-foreground/60">{label}</div>
      <div className="mt-1 font-display text-[34px] leading-none text-foreground" data-testid={`stat-${label}`}>
        {value}
        {unit && <span className="ml-1 text-[16px] text-foreground/60">{unit}</span>}
      </div>
    </motion.div>
  );
}

function Bar({ label, n, max, color }: { label: string; n: number; max: number; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-28 shrink-0 text-[15px]">{label}</span>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
        <motion.div className="h-full origin-left rounded-full" style={{ background: color, width: `${max ? (n / max) * 100 : 0}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      <span className="w-6 text-right font-display tabular-nums">{n}</span>
    </div>
  );
}

/** "Mes priorités du moment": focus areas from the latest speaking assessment (plan learnerSnapshot). */
function Priorites() {
  const { state } = useAppState();
  const [last] = latestAssessments(state, 1);
  const focus = last ? (last.focusAreas.length ? last.focusAreas : Object.entries(last.dimensions).filter(([, d]) => d.level === 'priorité').map(([k, d]) => `${k} — ${d.observation}`)) : [];
  const strengths = last ? Object.entries(last.dimensions).filter(([, d]) => d.level === 'point fort').map(([k]) => k) : [];
  return (
    <section className="rounded-[28px] border border-card-border bg-[hsl(248_50%_96%)] p-5" data-testid="section-priorites">
      <Eyebrow>Mes priorités du moment</Eyebrow>
      {!last ? (
        <p className="mt-2 text-[15px] italic text-muted-foreground">ChatGPT les ajoutera avec ton prochain plan, à partir de vos conversations.</p>
      ) : (
        <>
          <ul className="mt-2 space-y-1.5" data-testid="list-focus-areas">
            {focus.map((f) => (
              <li key={f} className="flex gap-2 text-[16px] leading-snug"><Flower size={15} className="mt-1 shrink-0" />{f}</li>
            ))}
          </ul>
          {strengths.length > 0 && <p className="mt-3 text-[14px] text-foreground/75">Points forts : {strengths.join(', ')}</p>}
          <p className="mt-2 text-[12px] italic text-muted-foreground">{last.source === 'diagnostic' ? 'Diagnostic' : 'Point ChatGPT'} du {formatShortFr(last.date)}</p>
        </>
      )}
    </section>
  );
}

export default function Addition() {
  const { state } = useAppState();
  const today = toDateKey();
  const pr = useMemo(() => computeProgress(state, today), [state, today]);
  const data = pr.all;
  const wk = pr.week;
  const studyCount = pr.totalStudyDays;
  // 5 weeks grid ending this week (Monday-first)
  const weeks = useMemo(() => {
    const dow = (fromDateKey(today).getDay() + 6) % 7;
    const start = addDays(today, -dow - 28);
    return Array.from({ length: 35 }, (_, i) => addDays(start, i));
  }, [today]);
  const vocab = pr.vocab;
  const h = Math.floor(pr.totalMinutes / 60);
  const m = pr.totalMinutes % 60;
  const skills = Object.entries(data.bySkill).sort((x, y) => y[1].rated - x[1].rated).slice(0, 6);
  const types = Object.entries(data.byType).sort((x, y) => y[1].planned - x[1].planned);
  const maxE = Math.max(1, ...Object.values(data.enjoy));
  const maxD = Math.max(1, ...Object.values(data.diff));
  const hasFeedback = Object.values(data.enjoy).some(Boolean) || Object.values(data.diff).some(Boolean);

  return (
    <div>
      <PageTitle eyebrow="Le bilan, sans reproche" title="L’Addition" sub="Ce que tu as savouré. Les jours sautés ne coûtent rien ici." />
      <div className="space-y-5 px-5">
        <Priorites />
        <section className="relative overflow-hidden rounded-[28px] bg-[hsl(48_95%_88%)] p-5 text-center">
          <CroissantRow count={pr.streak} max={14} size={28} />
          <div className="mt-2 font-display text-[24px] text-[hsl(28_60%_30%)]">{streakLabel(pr.streak)}</div>
          <p className="text-[14px] italic text-[hsl(28_40%_38%)]">{studyCount} jour{studyCount > 1 ? 's' : ''} de français au total</p>
        </section>

        {wk && pr.weekPlan && (
          <section className="rounded-[28px] border border-card-border bg-card p-5" data-testid="section-week">
            <Eyebrow>Cette semaine</Eyebrow>
            <div className="mt-1 font-display text-[18px] leading-snug text-primary">{pr.weekPlan.title}</div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted">
              <motion.div className="h-full origin-left rounded-full bg-[hsl(160_45%_58%)]" style={{ width: `${wk.planned ? (wk.done / wk.planned) * 100 : 0}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8 }} />
            </div>
            <div className={`mt-3 grid gap-2 text-center ${wk.optional ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <div className="rounded-2xl bg-[hsl(354_82%_95%)] py-2.5"><div className="font-display text-[22px] leading-none" data-testid="stat-week-core">{wk.coreDone}/{wk.core}</div><div className="mt-1 text-[12px] text-foreground/70">Essentiel</div></div>
              {wk.optional > 0 && <div className="rounded-2xl bg-[hsl(248_50%_93%)] py-2.5"><div className="font-display text-[22px] leading-none" data-testid="stat-week-optional">{wk.optionalDone}/{wk.optional}</div><div className="mt-1 text-[12px] text-foreground/70">En plus</div></div>}
              <div className="rounded-2xl bg-[hsl(24_88%_93%)] py-2.5"><div className="font-display text-[22px] leading-none" data-testid="stat-week-skipped">{wk.skipped}</div><div className="mt-1 text-[12px] text-foreground/70">Passées</div></div>
            </div>
            <p className="mt-3 text-[14px] text-muted-foreground" data-testid="text-week-minutes">{formatMinutes(wk.minutesDone)} savourées sur ~{formatMinutes(wk.plannedMinutes)} prévues</p>
          </section>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Stat i={0} label="Temps savouré" value={h > 0 ? `${h}h${String(m).padStart(2, '0')}` : m} unit={h > 0 ? undefined : 'min'} tint="hsl(354 82% 95%)" />
          <Stat i={1} label="7 derniers jours" value={pr.last7.days} unit={`j · ${formatMinutes(pr.last7.minutes)}`} tint="hsl(160 46% 89%)" />
          <Stat i={2} label="Mots gardés" value={state.vocab.length} tint="hsl(248 50% 93%)" />
          <Stat i={3} label="Desserts" value={pr.bonus.done} unit={`/ ${pr.bonus.total}`} tint="hsl(202 57% 91%)" />
        </div>
        <p className="-mt-2 text-center text-[13px] italic text-muted-foreground" data-testid="text-last28">Sur 4 semaines : {pr.last28.days} jour{pr.last28.days > 1 ? 's' : ''} de français, {formatMinutes(pr.last28.minutes)}</p>

        <section className="rounded-[28px] border border-card-border bg-card p-5">
          <Eyebrow>Cinq semaines au fournil</Eyebrow>
          <div className="mt-3 grid grid-cols-7 gap-1.5 text-center">
            {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i} className="font-display text-[11px] text-muted-foreground">{d}</span>)}
            {weeks.map((k) => {
              const mins = state.studyDays[k] ?? 0;
              const future = k > today;
              return (
                <div key={k} title={`${formatShortFr(k)} — ${mins} min`} className={`grid aspect-square place-items-center rounded-xl ${k === today ? 'ring-2 ring-accent' : ''} ${future ? 'opacity-30' : ''} ${mins > 0 ? 'bg-[hsl(48_95%_88%)]' : 'bg-muted/60'}`}>
                  {mins > 0 ? <Croissant size={22} /> : <span className="text-[11px] text-muted-foreground">{fromDateKey(k).getDate()}</span>}
                </div>
              );
            })}
          </div>
        </section>

        {types.length > 0 && (
          <section className="rounded-[28px] border border-card-border bg-card p-5" data-testid="section-by-type">
            <Eyebrow>Par type d’activité</Eyebrow>
            <div className="mt-3 space-y-2.5">
              {types.map(([t, v]) => (
                <div key={t}>
                  <Bar label={typeLabel(t)} n={v.done} max={v.planned} color="hsl(268 32% 62%)" />
                  <div className="ml-[124px] text-[12px] text-muted-foreground">{v.done}/{v.planned} faites{v.skipped ? ` · ${v.skipped} passée${v.skipped > 1 ? 's' : ''}` : ''}{v.minutes ? ` · ${formatMinutes(v.minutes)}` : ''}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-[28px] border border-card-border bg-card p-5">
          <Eyebrow>Tes ressentis</Eyebrow>
          {!hasFeedback ? (
            <p className="mt-2 text-[15px] italic text-muted-foreground">Dis ce que tu as pensé d’une activité (bouton « Mon ressenti ») et les tendances apparaîtront ici.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              <Bar label="Aimé" n={data.enjoy.aime} max={maxE} color="hsl(354 76% 64%)" />
              <Bar label="Neutre" n={data.enjoy.neutre} max={maxE} color="hsl(34 30% 70%)" />
              <Bar label="Pas aimé" n={data.enjoy.pas_aime} max={maxE} color="hsl(268 25% 55%)" />
              <div className="h-2" />
              <Bar label="Trop facile" n={data.diff.trop_facile} max={maxD} color="hsl(202 57% 62%)" />
              <Bar label="Juste bien" n={data.diff.juste_bien} max={maxD} color="hsl(160 40% 50%)" />
              <Bar label="Trop difficile" n={data.diff.trop_difficile} max={maxD} color="hsl(48 85% 55%)" />
            </div>
          )}
          {skills.length > 0 && (
            <div className="mt-5" data-testid="section-by-skill">
              <div className="font-display text-[15px] text-primary">Difficulté par compétence</div>
              <div className="mt-2 space-y-1.5">
                {skills.map(([k, v]) => (
                  <div key={k} className="flex items-center gap-2 text-[14px]">
                    <span className="w-28 shrink-0 truncate">{k}</span>
                    <div className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <span style={{ width: `${(v.trop_facile / v.rated) * 100}%`, background: 'hsl(202 57% 66%)' }} />
                      <span style={{ width: `${(v.juste_bien / v.rated) * 100}%`, background: 'hsl(160 40% 56%)' }} />
                      <span style={{ width: `${(v.trop_difficile / v.rated) * 100}%`, background: 'hsl(48 85% 60%)' }} />
                    </div>
                    <span className="w-5 text-right text-muted-foreground">{v.rated}</span>
                  </div>
                ))}
              </div>
              <p className="mt-1.5 text-[12px] text-muted-foreground">bleu : trop facile · vert : juste bien · jaune : trop difficile</p>
            </div>
          )}
          {[
            { t: 'Coups de cœur', l: data.loved },
            { t: 'Pas pour moi', l: data.disliked },
            { t: 'Un peu corsé', l: data.hard },
            { t: 'Trop tendre — on peut monter d’un cran', l: data.easy },
          ].map(({ t, l }) =>
            l.length ? (
              <div key={t} className="mt-4">
                <div className="font-display text-[15px] text-primary">{t}</div>
                <ul className="mt-1 space-y-0.5">{l.map((x, i) => <li key={`${x}-${i}`} className="text-[15px] text-foreground/80">· {x}</li>)}</ul>
              </div>
            ) : null,
          )}
        </section>

        <section className="rounded-[28px] border border-card-border bg-card p-5">
          <Eyebrow>Le Garde-Manger</Eyebrow>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[
              { l: 'À pratiquer', n: vocab.a_pratiquer, c: 'hsl(48 92% 86%)' },
              { l: 'Utilisés', n: vocab.utilise, c: 'hsl(354 82% 94%)' },
              { l: 'Maîtrisés', n: vocab.maitrise, c: 'hsl(160 46% 86%)' },
            ].map((x) => (
              <div key={x.l} className="rounded-2xl py-3" style={{ background: x.c }}>
                <div className="font-display text-[28px] leading-none">{x.n}</div>
                <div className="mt-1 text-[13px] text-foreground/70">{x.l}</div>
              </div>
            ))}
          </div>
        </section>
        <p className="pb-4 text-center text-[14px] italic text-muted-foreground">Chaque minute compte. Aucune ne se rattrape — elles s’ajoutent, c’est tout.</p>
      </div>
    </div>
  );
}
