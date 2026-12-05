// Speaking assessments and focus areas. They arrive in a plan's `learnerSnapshot`
// (written by ChatGPT each week) and are kept as a history in state.assessments.
import { ASSESSMENT_LEVELS, type Assessment, type AssessmentDimension, type AssessmentLevel, type AppState } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const isDateKey = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/**
 * Turn whatever ChatGPT wrote into a clean Assessment, keeping only usable parts.
 * Returns null when nothing meaningful is left (no focus areas, dimensions or notes).
 */
export function normalizeAssessment(
  raw: unknown,
  defaults: { id: string; date: string; planId?: string },
): Assessment | null {
  if (!isObj(raw)) return null;
  const focusAreas = Array.isArray(raw.focusAreas) ? raw.focusAreas.map(str).filter((x): x is string => !!x) : [];
  const dimensions: Record<string, AssessmentDimension> = {};
  if (isObj(raw.dimensions)) {
    for (const [name, d] of Object.entries(raw.dimensions)) {
      const observation = typeof d === 'string' ? str(d) : isObj(d) ? str(d.observation) : undefined;
      if (!observation || !name.trim()) continue;
      const level = isObj(d) && ASSESSMENT_LEVELS.includes(d.level as AssessmentLevel) ? (d.level as AssessmentLevel) : undefined;
      dimensions[name.trim()] = level ? { observation, level } : { observation };
    }
  }
  const notes = str(raw.notes);
  if (!focusAreas.length && !Object.keys(dimensions).length && !notes) return null;
  return {
    id: str(raw.id) ?? defaults.id,
    date: isDateKey(raw.date) ? raw.date : defaults.date,
    source: raw.source === 'diagnostic' ? 'diagnostic' : 'chatgpt',
    focusAreas,
    dimensions,
    ...(notes ? { notes } : {}),
    ...(defaults.planId ? { planId: defaults.planId } : {}),
  };
}

/** Insert or replace (same id) and keep the list sorted oldest → newest. */
export function upsertAssessment(list: Assessment[], a: Assessment): Assessment[] {
  return [...list.filter((x) => x.id !== a.id), a].sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id));
}

/** Most recent first. */
export function latestAssessments(state: Pick<AppState, 'assessments'>, n: number): Assessment[] {
  return [...(state.assessments ?? [])].sort((x, y) => y.date.localeCompare(x.date)).slice(0, n);
}
