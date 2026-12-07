import { progressKey } from './daily';
import { nextMonday, toDateKey } from './dates';
import { anchorPlan } from './seed';
import { normalizeAssessment, upsertAssessment } from './assessments';
import { BACKUP_KIND, SCHEMA_VERSION, type AppState, type BonusResource, type Plan, type PlanVocabItem, type VocabItem } from './types';

// ---------- Validation ----------

export interface PlanPreview {
  kind: 'plan';
  plan: Plan;
  title: string;
  dayCount: number;
  activityCount: number;
  dateRangeLabel: string;
  replacesExisting: boolean; // a plan with the same planId already exists
  /** true when the plan has no start date: the app asks which day it starts. */
  needsStartDate: boolean;
  /** Suggested start (existing plan's start when replacing, otherwise next Monday). */
  suggestedStart: string;
  hasSnapshot: boolean; // a usable learnerSnapshot will be saved to the assessments
  bonusCount: number; // new bonusResources that will join La Carte des Desserts
  vocabCount: number; // valid vocabItems to add or refresh in the Garde-Manger
}

export interface BackupPreview {
  kind: 'backup';
  state: AppState;
  exportedAt: string | null;
  counts: BackupCounts;
}

export type ImportParseResult =
  | { ok: true; preview: PlanPreview | BackupPreview }
  | { ok: false; errors: string[] };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

export function validatePlan(raw: unknown): string[] {
  const errors: string[] = [];
  if (!isObj(raw)) return ['Le fichier ne contient pas un objet JSON.'];
  if (!isStr(raw.schemaVersion)) errors.push('Champ « schemaVersion » manquant.');
  else if (!String(raw.schemaVersion).startsWith('1.'))
    errors.push(`Version de schéma non prise en charge : ${String(raw.schemaVersion)} (attendu : 1.x).`);
  if (!isStr(raw.planId)) errors.push('Champ « planId » manquant.');
  if (!isStr(raw.title)) errors.push('Champ « title » manquant.');
  if (!Array.isArray(raw.days) || raw.days.length === 0) {
    errors.push('Le plan doit contenir au moins un jour (« days »).');
    return errors;
  }
  const validateVocabItem = (v: unknown, label: string) => {
    if (!isObj(v) || !isStr(v.term)) errors.push(`${label} : « term » est requis.`);
    else {
      for (const key of ['meaning', 'example', 'source', 'notes'] as const) {
        if (v[key] !== undefined && typeof v[key] !== 'string') errors.push(`${label} : « ${key} » doit être un texte.`);
      }
      if (v.kind !== undefined && !['mot', 'expression', 'tournure', 'phrase'].includes(String(v.kind)))
        errors.push(`${label} : « kind » doit être mot, expression, tournure ou phrase.`);
    }
  };
  if (raw.vocabItems !== undefined) {
    if (!Array.isArray(raw.vocabItems)) errors.push('« vocabItems » doit être une liste.');
    else raw.vocabItems.forEach((v: unknown, i: number) => validateVocabItem(v, `Expression ${i + 1} du Garde-Manger`));
  }
  const seenDays = new Set<string>();
  const seenActs = new Set<string>();
  raw.days.forEach((day: unknown, i: number) => {
    const where = `Jour ${i + 1}`;
    if (!isObj(day)) {
      errors.push(`${where} : format invalide.`);
      return;
    }
    if (!isStr(day.dayId)) errors.push(`${where} : « dayId » manquant.`);
    else if (seenDays.has(day.dayId)) errors.push(`${where} : « dayId » en double (${day.dayId}).`);
    else seenDays.add(day.dayId);
    if (day.motDuJour !== undefined) validateVocabItem(day.motDuJour, `${where} — mot du jour`);
    if (day.expressionDuJour !== undefined) validateVocabItem(day.expressionDuJour, `${where} — expression du jour`);
    if (!isStr(day.label)) errors.push(`${where} : « label » manquant.`);
    if (!Array.isArray(day.activities)) {
      errors.push(`${where} : « activities » doit être une liste.`);
      return;
    }
    day.activities.forEach((a: unknown, j: number) => {
      const w = `${where}, activité ${j + 1}`;
      if (!isObj(a)) {
        errors.push(`${w} : format invalide.`);
        return;
      }
      if (!isStr(a.activityId)) errors.push(`${w} : « activityId » manquant.`);
      else if (seenActs.has(a.activityId)) errors.push(`${w} : « activityId » en double (${a.activityId}).`);
      else seenActs.add(a.activityId);
      if (!isStr(a.title)) errors.push(`${w} : « title » manquant.`);
      if (!isStr(a.instructions)) errors.push(`${w} : « instructions » manquantes.`);
      if (typeof a.estimatedMinutes !== 'number' || a.estimatedMinutes < 0)
        errors.push(`${w} : « estimatedMinutes » doit être un nombre de minutes.`);
      if (typeof a.isCore !== 'boolean') errors.push(`${w} : « isCore » doit être vrai ou faux.`);
      if (!isObj(a.resource) || !isStr(a.resource.title)) errors.push(`${w} : « resource.title » manquant.`);
    });
  });
  return errors;
}

export function isBackup(raw: unknown): boolean {
  return isObj(raw) && raw.kind === BACKUP_KIND && isObj(raw.data);
}

function validateBackup(raw: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const data = raw.data as Record<string, unknown>;
  if (!isStr(raw.schemaVersion)) errors.push('Champ « schemaVersion » manquant dans la sauvegarde.');
  if (!Array.isArray(data.plans)) errors.push('La sauvegarde ne contient pas de plans.');
  else data.plans.forEach((p, i) => validatePlan(p).forEach((e) => errors.push(`Plan ${i + 1} — ${e}`)));
  for (const key of ['vocab', 'interests', 'notes', 'bonus', 'assessments'] as const) {
    if (data[key] !== undefined && !Array.isArray(data[key])) errors.push(`« ${key} » doit être une liste.`);
  }
  for (const key of ['progress', 'studyDays', 'reviews'] as const) {
    if (data[key] !== undefined && !isObj(data[key])) errors.push(`« ${key} » doit être un objet.`);
  }
  if (Array.isArray(data.vocab))
    data.vocab.forEach((v, i) => {
      if (!isObj(v) || !isStr(v.term) || !isStr(v.id)) errors.push(`Mot ${i + 1} du Garde-Manger : « id » et « term » sont requis.`);
    });
  if (Array.isArray(data.bonus))
    data.bonus.forEach((b, i) => {
      if (!isObj(b) || !isStr(b.title) || !isStr(b.url)) errors.push(`Dessert ${i + 1} : « title » et « url » sont requis.`);
    });
  return errors;
}

/** Parse file text. Never mutates state — callers confirm, then apply. */
export function parseImportFile(text: string, current: AppState): ImportParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['Ce fichier n’est pas un JSON valide. Vérifie qu’il n’a pas été tronqué ou modifié.'] };
  }
  if (isBackup(raw)) {
    const r = raw as Record<string, unknown>;
    const errors = validateBackup(r);
    if (errors.length) return { ok: false, errors };
    const state = normalizeState(r.data as Record<string, unknown>);
    return {
      ok: true,
      preview: {
        kind: 'backup',
        state,
        exportedAt: isStr(r.exportedAt) ? r.exportedAt : null,
        counts: countRecords(state),
      },
    };
  }
  const errors = validatePlan(raw);
  if (errors.length) return { ok: false, errors };
  const plan = raw as Plan;
  const activityCount = plan.days.reduce((n, d) => n + d.activities.length, 0);
  const start = plan.dateRange?.startDate;
  const existing = current.plans.find((p) => p.planId === plan.planId);
  return {
    ok: true,
    preview: {
      kind: 'plan',
      plan,
      title: plan.title,
      dayCount: plan.days.length,
      activityCount,
      dateRangeLabel: start
        ? `${start}${plan.dateRange?.endDate ? ` → ${plan.dateRange.endDate}` : ''}`
        : 'Sans dates — choisis le premier jour',
      replacesExisting: !!existing,
      needsStartDate: !start,
      suggestedStart: existing?.dateRange?.startDate ?? nextMonday(toDateKey()),
      hasSnapshot: !!normalizeAssessment(plan.learnerSnapshot, { id: 'x', date: toDateKey() }),
      bonusCount: mergePlanBonus(current.bonus, plan).length - current.bonus.length,
      vocabCount: collectPlanVocab(plan).length,
    },
  };
}

/**
 * Apply a plan import. Same planId → the plan is replaced (no duplicate activities);
 * progress for activities whose IDs still exist is kept. The imported plan becomes active.
 */
export function applyPlanImport(state: AppState, plan: Plan, startDate?: string): AppState {
  const existing = state.plans.find((p) => p.planId === plan.planId);
  // Plans with their own startDate keep it (anchorPlan ignores startKey); others use the chosen day.
  const startKey = startDate ?? existing?.dateRange?.startDate ?? toDateKey();
  const anchored = anchorPlan(structuredClone(plan), startKey);
  const plans = existing
    ? state.plans.map((p) => (p.planId === plan.planId ? anchored : p))
    : [...state.plans, anchored];
  const validKeys = new Set(
    anchored.days.flatMap((d) => d.activities.map((a) => progressKey(anchored.planId, a.activityId))),
  );
  const progress = Object.fromEntries(
    Object.entries(state.progress).filter(
      ([k]) => !k.startsWith(`${anchored.planId}::`) || validKeys.has(k),
    ),
  );
  // learnerSnapshot → assessment history (one per plan: re-importing replaces it).
  const snap = normalizeAssessment(plan.learnerSnapshot, { id: `${anchored.planId}-snapshot`, date: toDateKey(), planId: anchored.planId });
  const assessments = snap ? upsertAssessment(state.assessments ?? [], { ...snap, id: `${anchored.planId}-snapshot` }) : (state.assessments ?? []);
  return { ...state, plans, progress, assessments, bonus: mergePlanBonus(state.bonus, plan), vocab: mergePlanVocab(state.vocab, plan), activePlanId: anchored.planId };
}


/**
 * Optional vocabItems in a weekly plan join the Garde-Manger.
 * Terms are matched case-insensitively after whitespace normalization. Existing ids,
 * creation dates and learner mastery statuses are preserved; supplied learning content is refreshed.
 */
function collectPlanVocab(plan: Plan): PlanVocabItem[] {
  const extra: PlanVocabItem[] = [...(Array.isArray(plan.vocabItems) ? plan.vocabItems : [])];
  for (const day of plan.days) {
    if (day.motDuJour) extra.push(day.motDuJour);
    if (day.expressionDuJour) extra.push(day.expressionDuJour);
  }
  const seen = new Set<string>();
  return extra.filter((v) => {
    if (!isStr(v.term)) return false;
    const key = v.term.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr-FR');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function mergePlanVocab(vocab: VocabItem[], plan: Plan): VocabItem[] {
  const extra = collectPlanVocab(plan);
  const result = [...vocab];
  const now = new Date().toISOString();
  const keyOf = (term: string) => term.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr-FR');
  const seen = new Set<string>();
  extra.forEach((raw, i) => {
    if (!isObj(raw) || !isStr(raw.term)) return;
    const term = raw.term.trim().replace(/\s+/g, ' ');
    const key = keyOf(term);
    if (seen.has(key)) return;
    seen.add(key);
    const existingIndex = result.findIndex((v) => keyOf(v.term) === key);
    const content = {
      term,
      meaning: isStr(raw.meaning) ? raw.meaning.trim() : undefined,
      example: isStr(raw.example) ? raw.example.trim() : undefined,
      source: isStr(raw.source) ? raw.source.trim() : undefined,
      notes: isStr(raw.notes) ? raw.notes.trim() : undefined,
      kind: ['mot', 'expression', 'tournure', 'phrase'].includes(String(raw.kind)) ? raw.kind as VocabItem['kind'] : undefined,
    };
    if (existingIndex >= 0) {
      const previous = result[existingIndex];
      result[existingIndex] = { ...previous, ...content, status: previous.status, id: previous.id, createdAt: previous.createdAt, updatedAt: now };
    } else {
      result.push({ ...content, id: `${plan.planId}-vocab-${i + 1}`, status: 'a_pratiquer', createdAt: now });
    }
  });
  return result;
}

/**
 * Optional `bonusResources` in a plan join La Carte des Desserts.
 * Entries need a title and an http(s) URL; URLs already on the menu are not duplicated.
 */
function mergePlanBonus(bonus: BonusResource[], plan: Plan): BonusResource[] {
  const extra = Array.isArray(plan.bonusResources) ? plan.bonusResources : [];
  const seen = new Set(bonus.map((b) => b.url.trim().toLowerCase()));
  const now = new Date().toISOString();
  const added: BonusResource[] = [];
  extra.forEach((raw, i) => {
    if (!isObj(raw) || !isStr(raw.title) || !isStr(raw.url) || !/^https?:\/\//i.test(raw.url)) return;
    const key = raw.url.trim().toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    added.push({
      id: `${plan.planId}-bonus-${i + 1}`,
      title: raw.title.trim(),
      url: raw.url.trim(),
      publisher: isStr(raw.publisher) ? raw.publisher : undefined,
      description: isStr(raw.description) ? raw.description : undefined,
      topic: isStr(raw.topic) ? raw.topic : plan.theme ?? 'Divers',
      format: isStr(raw.format) ? raw.format.toLowerCase() : 'podcast',
      estimatedMinutes: typeof raw.estimatedMinutes === 'number' ? raw.estimatedMinutes : undefined,
      addedAt: now,
    });
  });
  return added.length ? [...bonus, ...added] : bonus;
}

/** Fill in any missing collections (older saves / backups) without dropping unknown fields. */
export function normalizeState(data: Record<string, unknown>): AppState {
  return {
    ...data,
    schemaVersion: isStr(data.schemaVersion) ? data.schemaVersion : SCHEMA_VERSION,
    profile: isObj(data.profile) ? data.profile : {},
    preferences: isObj(data.preferences) ? data.preferences : {},
    plans: (data.plans as Plan[]) ?? [],
    activePlanId: isStr(data.activePlanId) ? data.activePlanId : ((data.plans as Plan[])?.[0]?.planId ?? null),
    progress: (data.progress as AppState['progress']) ?? {},
    studyDays: (data.studyDays as AppState['studyDays']) ?? {},
    vocab: (data.vocab as AppState['vocab']) ?? [],
    interests: (data.interests as AppState['interests']) ?? [],
    notes: (data.notes as AppState['notes']) ?? [],
    bonus: (data.bonus as AppState['bonus']) ?? [],
    reviews: isObj(data.reviews) ? (data.reviews as AppState['reviews']) : {},
    assessments: Array.isArray(data.assessments) ? (data.assessments as AppState['assessments']) : [],
    settings: isObj(data.settings)
      ? (data.settings as unknown as AppState['settings'])
      : { createdAt: new Date().toISOString() },
  };
}

// ---------- Export ----------

export interface BackupCounts {
  plans: number;
  activities: number;
  progress: number;
  feedback: number;
  vocab: number;
  interests: number;
  notes: number;
  bonus: number;
  studyDays: number;
  reviews: number;
  assessments: number;
}

export function countRecords(state: AppState): BackupCounts {
  return {
    plans: state.plans.length,
    activities: state.plans.reduce((n, p) => n + p.days.reduce((m, d) => m + d.activities.length, 0), 0),
    progress: Object.keys(state.progress).length,
    feedback: Object.values(state.progress).filter((p) => p.feedback).length,
    vocab: state.vocab.length,
    interests: state.interests.length,
    notes: state.notes.length,
    bonus: state.bonus.length,
    studyDays: Object.keys(state.studyDays).length,
    reviews: Object.keys(state.reviews ?? {}).length,
    assessments: (state.assessments ?? []).length,
  };
}

export function buildBackup(state: AppState) {
  return {
    kind: BACKUP_KIND,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'Rachatouille (Mon Français)',
    data: state,
  };
}

export function downloadFile(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportBackupFile(state: AppState) {
  downloadFile(`rachatouille-sauvegarde-${toDateKey()}.json`, JSON.stringify(buildBackup(state), null, 2));
}

export function exportPlanFile(plan: Plan) {
  downloadFile(`rachatouille-plan-${plan.planId}.json`, JSON.stringify(plan, null, 2));
}



/**
 * Export a compact, dated learning record for one plan/week.
 * Unlike the master backup, this contains only that plan's activity record and
 * learner data created or updated during its date range.
 */
export function buildWeeklyRecord(state: AppState, plan: Plan) {
  const datedDays = plan.days.map((day) => day.date).filter((d): d is string => typeof d === 'string' && /^\\d{4}-\\d{2}-\\d{2}$/.test(d));
  const startDate = datedDays.length ? [...datedDays].sort()[0] : plan.dateRange?.startDate ?? toDateKey();
  const endDate = datedDays.length ? [...datedDays].sort().at(-1)! : plan.dateRange?.endDate ?? startDate;
  const start = new Date(`${startDate}T00:00:00.000Z`).getTime();
  const end = new Date(`${endDate}T23:59:59.999Z`).getTime();
  const inRange = (iso?: string) => {
    if (!iso) return false;
    const time = new Date(iso).getTime();
    return Number.isFinite(time) && time >= start && time <= end;
  };
  const activities = plan.days.flatMap((day) => day.activities.map((activity) => {
    const record = state.progress[progressKey(plan.planId, activity.activityId)];
    return {
      date: day.date ?? null,
      day: day.label,
      activityId: activity.activityId,
      type: activity.type,
      title: activity.title,
      status: record?.status ?? 'not_started',
      minutesSpent: record?.minutesSpent,
      completedAt: record?.completedAt,
      feedback: record?.feedback,
    };
  }));
  return {
    kind: 'rachatouille-weekly-record',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'Rachatouille (Mon Français)',
    period: { startDate, endDate },
    plan: { planId: plan.planId, title: plan.title, theme: plan.theme, level: plan.level },
    activities,
    weeklyReview: state.reviews?.[plan.planId] ?? null,
    newVocabulary: state.vocab.filter((v) => inRange(v.createdAt) || inRange(v.updatedAt)),
    notes: state.notes.filter((n) => inRange(n.createdAt)),
    studyDays: Object.fromEntries(Object.entries(state.studyDays).filter(([date]) => date >= startDate && date <= endDate)),
    assessments: (state.assessments ?? []).filter((a) => a.date >= startDate && a.date <= endDate),
    dailyVocabulary: plan.days.flatMap((day) => [
      ...(day.motDuJour ? [{ date: day.date ?? null, role: 'motDuJour', ...day.motDuJour }] : []),
      ...(day.expressionDuJour ? [{ date: day.date ?? null, role: 'expressionDuJour', ...day.expressionDuJour }] : []),
    ]),
  };
}

export function exportWeeklyRecordFile(state: AppState, plan: Plan) {
  const record = buildWeeklyRecord(state, plan);
  downloadFile(
    `rachatouille-suivi-${record.period.startDate}-au-${record.period.endDate}.json`,
    JSON.stringify(record, null, 2),
  );
}
\n// ---------- Markdown summary for ChatGPT ----------
// Lives in markdown.ts; re-exported here so existing imports keep working.
export { buildMarkdownSummary } from './markdown';
