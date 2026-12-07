// Markdown "bilan" for ChatGPT: everything needed to write the next weekly plan as JSON.
// Human-in-the-loop handoff (brief §13): export → paste into ChatGPT → import the JSON it returns.
import { activePlan, croissantStreak } from './daily';
import { addDays, fromDateKey, nextMonday, toDateKey } from './dates';
import { computeStats, planLogs, typeLabel, type Stats } from './progress';
import { REVIEW_QUESTIONS, WORKLOAD_LABEL } from './review';
import { guessKind } from './search';
import { latestAssessments } from './assessments';
import { SCHEMA_VERSION, type AppState, type Plan, type VocabItem, type VocabStatus } from './types';

const ENJOY: Record<string, string> = { aime: 'aimé', neutre: 'neutre', pas_aime: 'pas aimé' };
const DIFF: Record<string, string> = { trop_facile: 'trop facile', juste_bien: 'juste bien', trop_difficile: 'trop difficile' };
const STATUS_LABEL: Record<VocabStatus, string> = { a_pratiquer: 'À pratiquer', utilise: 'Utilisé avec succès', maitrise: 'Maîtrisé / à l’aise' };

const asList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []);
const asStr = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const oneLine = (s: string) => s.replace(/\s*\n+\s*/g, ' / ').trim();
const uniq = (xs: string[]) => [...new Map(xs.map((x) => [x.toLowerCase(), x])).values()];

export { nextMonday } from './dates';

const WEEKDAY = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const weekday = (k: string) => WEEKDAY[fromDateKey(k).getDay()];

/**
 * First day of the next plan: the day after the current plan ends if that is still ahead,
 * otherwise the next Monday.
 */
export function nextPlanStart(state: AppState, today: string): string {
  const plan = activePlan(state);
  const last = plan ? planLogs(state, plan).map((l) => l.date).sort().at(-1) : undefined;
  if (last && last >= today) return addDays(last, 1);
  return nextMonday(today);
}

/** A planId that doesn't exist yet: semaine-N where N follows the number of plans already imported. */
export function suggestPlanId(state: AppState, start: string): string {
  const ids = new Set(state.plans.map((p) => p.planId));
  let n = state.plans.length + 1;
  while (ids.has(`rachatouille-semaine-${n}-${start}`)) n++;
  return `rachatouille-semaine-${n}-${start}`;
}

function statsLine(s: Stats): string[] {
  return [
    `- Essentiel : **${s.coreDone}/${s.core}** terminées · En plus : **${s.optionalDone}/${s.optional}** · Passées : ${s.skipped} · Pas commencées : ${s.notStarted}`,
    `- Temps : **${s.minutesDone} min** consignées sur ~${s.plannedMinutes} min prévues`,
  ];
}

function vocabLine(v: VocabItem): string {
  const bits = [`**${v.term}**`, `_${guessKindLabel(v)}_`];
  let line = `- ${bits.join(' ')}`;
  if (v.meaning) line += ` — ${oneLine(v.meaning)}`;
  const extra = [
    v.example && `ex. « ${oneLine(v.example)} »`,
    v.source && `source : ${oneLine(v.source)}`,
    v.notes && `note : ${oneLine(v.notes)}`,
    `gardé le ${v.createdAt.slice(0, 10)}`,
  ].filter(Boolean);
  return `${line} (${extra.join(' · ')})`;
}
const KIND_FR: Record<string, string> = { mot: 'mot', expression: 'expression', tournure: 'tournure', phrase: 'phrase' };
const guessKindLabel = (v: VocabItem) => KIND_FR[v.kind ?? guessKind(v.term)];

function weekSummary(state: AppState, plan: Plan): string {
  const s = computeStats(planLogs(state, plan));
  return `- \`${plan.planId}\` — ${plan.title} : Essentiel ${s.coreDone}/${s.core}, En plus ${s.optionalDone}/${s.optional}, passées ${s.skipped}, ${s.minutesDone} min${s.loved.length ? ` · aimé : ${s.loved.join(', ')}` : ''}${s.hard.length ? ` · trop difficile : ${s.hard.join(', ')}` : ''}`;
}

export function buildMarkdownSummary(state: AppState, today: string = toDateKey()): string {
  const plan = activePlan(state);
  const profile = state.profile ?? {};
  const L: string[] = [];
  const h = (t: string) => L.push('', t, '');
  let n = 0;
  const sec = (t: string) => h(`## ${++n}. ${t}`);

  const start = nextPlanStart(state, today);
  const newPlanId = suggestPlanId(state, start);

  L.push(`# Bilan Rachatouille — semaine du ${plan ? planLogs(state, plan)[0]?.date ?? today : today}`);
  L.push('');
  L.push(`_Exporté le ${today} depuis Rachatouille, mon application d’immersion. Utilise tout ce qui suit pour créer mon **plan de la semaine prochaine** au format JSON (schemaVersion ${SCHEMA_VERSION}), que j’importerai ensuite dans l’application. Les consignes et le modèle JSON sont à la fin._`);

  // ----- 1. Profile -----
  sec('Mon profil');
  const p = (k: string, label: string) => {
    const v = asStr(profile[k]);
    if (v) L.push(`- **${label} :** ${v}`);
  };
  p('currentLevel', 'Niveau actuel');
  p('targetLevel', 'Objectif');
  p('targetContext', 'Contexte');
  p('learningPhilosophy', 'Façon d’apprendre');
  const prefs = asList(profile.contentPreferences);
  if (prefs.length) L.push(`- **Formats préférés :** ${prefs.join(', ')}`);
  const dims = asList(profile.assessmentDimensions);
  if (dims.length) L.push(`- **Dimensions suivies à l’oral :** ${dims.join(', ')}`);

  // ----- 2. Schedule -----
  sec('Emploi du temps et contraintes');
  const base = (profile.weeklyBaseline ?? {}) as Record<string, unknown>;
  const dMin = base.dailyImmersionMinutes ?? 20;
  const dMax = base.dailyImmersionMinutesMax ?? 30;
  const deep = base.deepSessionMinutes ?? 60;
  L.push(`- **Rythme de base :** ${dMin}–${dMax} min par jour + une séance approfondie d’environ ${deep} min par semaine`);
  if (asStr(base.weeklyCheckIn)) L.push(`- **Bilan hebdomadaire :** ${base.weeklyCheckIn}`);
  asList(profile.scheduleConstraints).forEach((c) => L.push(`- ${c}`));
  const review = plan ? state.reviews?.[plan.planId] : undefined;
  const nextSched = asStr(review?.answers?.nextSchedule);
  L.push(nextSched ? `- **Semaine prochaine (à respecter en priorité) :** ${oneLine(nextSched)}` : '- **Semaine prochaine :** pas de contrainte particulière signalée.');
  if (review?.workload) L.push(`- **Charge souhaitée pour la semaine prochaine :** ${WORKLOAD_LABEL[review.workload]}`);

  if (plan) {
    const logs = planLogs(state, plan);
    const s = computeStats(logs);
    const dates = logs.map((l) => l.date).sort();
    const studyInPlan = new Set(Object.entries(state.studyDays).filter(([d, m]) => m > 0 && d >= dates[0] && d <= dates[dates.length - 1]).map(([d]) => d));

    // ----- 3. Numbers -----
    sec('La semaine écoulée en chiffres');
    L.push(`- **Plan :** ${plan.title} (\`${plan.planId}\`)`);
    if (plan.theme) L.push(`- **Thème :** ${plan.theme}`);
    L.push(`- **Dates :** du ${dates[0]} au ${dates[dates.length - 1]}`);
    L.push(...statsLine(s));
    L.push(`- **Jours où j’ai fait du français :** ${studyInPlan.size}/${plan.days.length} · série actuelle : ${croissantStreak(state, today).count} jour(s) d’affilée`);
    L.push('');
    L.push('| Type | Prévues | Terminées | Passées | Minutes réelles / prévues |');
    L.push('|---|---|---|---|---|');
    for (const [t, v] of Object.entries(s.byType)) L.push(`| ${typeLabel(t)} (\`${t}\`) | ${v.planned} | ${v.done} | ${v.skipped} | ${v.minutes} / ${v.plannedMinutes} |`);

    // ----- 4. Day by day -----
    sec('Jour par jour');
    let lastDay = '';
    for (const l of logs) {
      if (l.dayId !== lastDay) {
        if (lastDay) L.push('');
        L.push(`### ${l.dayLabel} — ${l.date}`);
        lastDay = l.dayId;
      }
      const a = l.activity;
      const pr = l.progress;
      const status = pr?.status === 'done' ? `terminé${pr.completedOn ? ` le ${pr.completedOn}` : ''}` : pr?.status === 'skipped' ? 'passé' : 'pas commencé';
      L.push(`- **${a.title}** [${a.isCore ? 'Essentiel' : 'En plus'} · ${typeLabel(a.type)}] — ${status}`);
      const r = a.resource;
      if (r?.title) L.push(`  - Ressource : ${r.title}${r.publisher ? ` (${r.publisher})` : ''}${r.url ? ` — ${r.url}` : ''}`);
      L.push(`  - Temps : prévu ${a.estimatedMinutes} min${pr?.status === 'done' ? ` · réel ${pr.minutesSpent ?? 0} min` : ''}`);
      if (a.skillFocus?.length) L.push(`  - Compétences : ${a.skillFocus.join(', ')}`);
      const f = pr?.feedback;
      const feel = [f?.enjoyment && ENJOY[f.enjoyment], f?.difficulty && DIFF[f.difficulty]].filter(Boolean);
      if (feel.length) L.push(`  - Ressenti : ${feel.join(', ')}`);
      if (f?.note) L.push(`  - Ma note : « ${oneLine(f.note)} »`);
    }

    // ----- 5. Highlights -----
    sec('Ce qui ressort');
    const list = (label: string, xs: string[]) => L.push(`- **${label} :** ${xs.length ? xs.join(' ; ') : '—'}`);
    list('Coups de cœur', s.loved);
    list('Pas aimé', s.disliked);
    list('Trop difficile', s.hard);
    list('Trop facile', s.easy);
    list('Passé', logs.filter((l) => l.progress?.status === 'skipped').map((l) => l.activity.title));
    const skills = Object.entries(s.bySkill);
    if (skills.length) {
      L.push('- **Difficulté ressentie par compétence :**');
      for (const [k, v] of skills) L.push(`  - ${k} : ${[v.trop_facile && `${v.trop_facile}× trop facile`, v.juste_bien && `${v.juste_bien}× juste bien`, v.trop_difficile && `${v.trop_difficile}× trop difficile`].filter(Boolean).join(', ')}`);
    }

    // ----- 6. Review -----
    sec('Mon bilan du dimanche');
    const answered = REVIEW_QUESTIONS.filter((q) => asStr(review?.answers?.[q.id]));
    if (!answered.length && !review?.workload) L.push('_Pas de bilan écrit cette semaine — base-toi sur les données ci-dessus et pose-moi au plus une ou deux questions essentielles._');
    for (const q of answered) L.push(`- **${q.label} :** ${oneLine(review!.answers[q.id])}`);
    if (review?.workload) L.push(`- **Charge pour la semaine prochaine :** ${WORKLOAD_LABEL[review.workload]}`);
  }

  // ----- Speaking assessments (last 3, newest first) -----
  sec('Mon oral : derniers points');
  const recent = latestAssessments(state, 3);
  if (!recent.length) L.push('_Aucun point enregistré pour l’instant. Ajoute un `learnerSnapshot` dans ce plan (voir les consignes)._');
  for (const a of recent) {
    L.push(`### ${a.date} — ${a.source === 'diagnostic' ? 'diagnostic structuré' : 'point ChatGPT'}${a.planId ? ` (plan \`${a.planId}\`)` : ''}`);
    if (a.focusAreas.length) L.push(`- **Priorités :** ${a.focusAreas.join(' ; ')}`);
    for (const [k, d] of Object.entries(a.dimensions)) L.push(`- **${k}**${d.level ? ` (${d.level})` : ''} : ${oneLine(d.observation)}`);
    if (a.notes) L.push(`- **Notes :** ${oneLine(a.notes)}`);
    L.push('');
  }

  // ----- Vocab -----
  sec('Mon Garde-Manger (vocabulaire)');
  if (!state.vocab.length) L.push('_Vide pour l’instant._');
  for (const st of ['a_pratiquer', 'utilise', 'maitrise'] as VocabStatus[]) {
    const items = state.vocab.filter((v) => v.status === st);
    if (!items.length) continue;
    L.push(`### ${STATUS_LABEL[st]} (${items.length})`);
    items.forEach((v) => L.push(vocabLine(v)));
    L.push('');
  }

  // ----- 8. Interests -----
  sec('Mes envies et ce que j’évite');
  const likes = uniq([...asList(profile.interests), ...state.interests.filter((i) => i.kind === 'interet').map((i) => i.text)]);
  const avoid = uniq([...asList(profile.avoid), ...state.interests.filter((i) => i.kind === 'a_eviter').map((i) => i.text)]);
  const added = state.interests.filter((i) => i.kind === 'interet').map((i) => i.text);
  L.push(`- **Centres d’intérêt :** ${likes.join(', ') || '—'}`);
  if (added.length) L.push(`- **Ajoutés récemment dans l’app (à privilégier) :** ${added.join(', ')}`);
  L.push(`- **À éviter :** ${avoid.join(', ') || '—'}`);

  // ----- 9. Notes -----
  sec('Mes notes libres');
  if (!state.notes.length) L.push('_Aucune._');
  state.notes.forEach((n) => L.push(`- (${n.createdAt.slice(0, 10)}) ${oneLine(n.text)}`));

  // ----- 10. Bonus -----
  sec('La Carte des Desserts (ressources bonus)');
  const done = state.bonus.filter((b) => b.done);
  const todo = state.bonus.filter((b) => !b.done);
  L.push(`- **Déjà dégustées (ne pas reproposer telles quelles) :** ${done.length ? done.map((b) => `${b.title}${b.publisher ? ` (${b.publisher})` : ''}`).join(' ; ') : '—'}`);
  L.push(`- **Encore sur la carte :** ${todo.length ? todo.map((b) => b.title).join(' ; ') : '—'}`);

  // ----- 11. History -----
  const older = state.plans.filter((x) => x.planId !== plan?.planId);
  if (older.length) {
    sec('Semaines précédentes');
    older.forEach((x) => L.push(weekSummary(state, x)));
    L.push(`- planIds déjà utilisés : ${state.plans.map((x) => `\`${x.planId}\``).join(', ')}`);
  }

  // ----- 12. Instructions -----
  sec(`Consignes pour le plan suivant`);
  [
    `Réponds avec **un seul fichier JSON valide** (pas de commentaires), schemaVersion "${SCHEMA_VERSION}", que je pourrai importer tel quel.`,
    `Utilise un **nouveau planId** : \`${newPlanId}\` (un planId déjà utilisé remplacerait l’ancienne semaine). Chaque \`dayId\` et \`activityId\` doit être unique dans le plan.`,
    `Sept jours, du ${weekday(start)} ${start} au ${weekday(addDays(start, 6))} ${addDays(start, 6)} : \`dateRange.startDate\` = "${start}", \`dateRange.endDate\` = "${addDays(start, 6)}", \`dateMode\` = "absolute".`,
    'Sépare clairement **Essentiel** (`isCore: true`, réaliste) et **En plus** (`isCore: false`, facultatif). Environ 20–30 min d’Essentiel par jour + une séance approfondie (`deep-session`) d’environ 60 min.',
    'Respecte mon emploi du temps (« Emploi du temps et contraintes ») : écoute plutôt du mardi au vendredi (trajet), week-ends légers et déplaçables, pas de backlog, garde de la marge.',
    'Au moins **une vraie activité de conversation** (`speaking`), reliée au thème de la semaine, avec les dimensions d’évaluation de « Mon profil ».',
    'Ajoute un **`learnerSnapshot`** : ton point qualitatif sur mon oral d’après nos conversations récentes, comparé aux points précédents (« Mon oral : derniers points »). 2 à 4 `focusAreas` concrètes, une observation par dimension avec `level` = "point fort", "en progrès" ou "priorité". Pas de note chiffrée ; s’il te manque des éléments, dis-le dans `notes` plutôt que d’inventer.',
    'Termine par un court bilan (`reflection`) le dernier jour, idéalement le dimanche (jour de mon bilan hebdomadaire).',
    'Ressources **réelles et vérifiées** : titre exact, éditeur, URL directe qui existe aujourd’hui, durée approximative, disponible au **Canada** (signale les restrictions dans `availabilityNote`). N’invente jamais un titre, une URL ou une durée ; si un épisode précis n’est pas vérifiable, indique clairement que c’est une page de découverte.',
    'Adapte le thème, les formats, la difficulté et la charge à mes ressentis (« Jour par jour », « Ce qui ressort », « Mon bilan du dimanche ») et à mes envies (« Mes envies et ce que j’évite »). Évite ce que je n’aime pas.',
    'Réutilise naturellement quelques mots « À pratiquer » du Garde-Manger dans les consignes ou la conversation, sans tous les forcer.',
    'Pour **chacun des sept jours**, renseigne `motDuJour` et `expressionDuJour` directement dans l’objet du jour : un mot utile et une expression idiomatique/naturelle, avec sens, exemple en contexte et `kind`. Fais-les varier au fil de la semaine et relie-les si possible au thème et aux activités. Ces deux entrées apparaîtront sur l’écran d’accueil et seront ajoutées au Garde-Manger automatiquement.',
    'Consignes en français, ton bienveillant, sans exercices scolaires.',
    'Facultatif : ajoute 3 à 6 ressources bonus dans `bonusResources` (titre, éditeur, URL vérifiée, thème, format, durée) — elles rejoindront ma Carte des Desserts.',
  ].forEach((x, i) => L.push(`${i + 1}. ${x}`));

  // ----- 13. Skeleton -----
  sec(`Modèle JSON attendu`);
  const skeleton = {
    schemaVersion: SCHEMA_VERSION,
    planId: newPlanId,
    title: 'Semaine N — Thème de la semaine',
    language: 'fr-FR',
    level: asStr(profile.currentLevel) ?? 'B2',
    dateRange: { startDate: start, endDate: addDays(start, 6), dateMode: 'absolute' },
    estimatedDailyMinutes: '20–30',
    deepSessionMinutes: 60,
    theme: '…',
    learningObjectives: ['…'],
    learnerSnapshot: {
      date: today,
      source: 'chatgpt',
      focusAreas: ['…', '…'],
      dimensions: Object.fromEntries(
        (dims.length ? dims : ['fluidité', 'grammaire', 'vocabulaire', 'idiomaticité', 'compréhension orale', 'nuance et registre']).map((d) => [d, { observation: '…', level: 'en progrès' }]),
      ),
      notes: '…',
    },
    days: [
      {
        dayId: 'day-1',
        label: weekday(start).replace(/^./, (c) => c.toUpperCase()),
        date: start,
        motDuJour: { term: 'un mot utile', meaning: 'Définition courte et précise.', example: 'Une phrase naturelle en contexte.', kind: 'mot' },
        expressionDuJour: { term: 'une expression idiomatique', meaning: 'Explication de son sens et de son registre.', example: 'Une phrase naturelle en contexte.', kind: 'expression' },
        activities: [
          {
            activityId: 'day-1-core',
            type: 'listening | video | speaking | deep-session | reflection | reading',
            title: '…',
            isCore: true,
            estimatedMinutes: 25,
            resource: { title: 'Titre exact — Émission', publisher: '…', url: 'https://…', language: 'fr-FR', availabilityNote: '…' },
            instructions: 'Consignes en français…',
            reflectionPrompt: '…',
            optionalExtensions: ['…'],
            skillFocus: ['compréhension orale', '…'],
            status: 'not_started',
          },
        ],
      },
    ],
    bonusResources: [
      { title: '…', publisher: '…', url: 'https://…', description: '…', topic: '…', format: 'podcast | vidéo | article | catalogue', estimatedMinutes: 20 },
    ],
  };
  L.push('```json');
  L.push(JSON.stringify(skeleton, null, 2));
  L.push('```');
  L.push('');
  return L.join('\n');
}
