// Accent- and case-insensitive search helpers for the bonus library and the Garde-Manger.
import type { BonusResource, VocabItem, VocabKind, VocabStatus } from './types';

/** "Écoute" -> "ecoute": lower-case, strip accents, collapse spaces. */
export function fold(s: string | undefined | null): string {
  return (s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every word of the query must appear somewhere in the haystack fields. */
export function matches(query: string, fields: Array<string | undefined>): boolean {
  const words = fold(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const hay = fold(fields.filter(Boolean).join(' '));
  return words.every((w) => hay.includes(w));
}

// ---------- Bonus library ----------

export type LengthBucket = 'court' | 'moyen' | 'long' | 'inconnu';
export const LENGTH_LABEL: Record<Exclude<LengthBucket, 'inconnu'>, string> = {
  court: '≤ 15 min',
  moyen: '15–35 min',
  long: '35 min et +',
};

export function lengthBucket(minutes?: number): LengthBucket {
  if (!minutes || minutes <= 0) return 'inconnu';
  if (minutes <= 15) return 'court';
  if (minutes <= 35) return 'moyen';
  return 'long';
}

export interface BonusFilter {
  query?: string;
  topic?: string | null;
  format?: string | null;
  length?: LengthBucket | null;
  hideDone?: boolean;
}

export function filterBonus(items: BonusResource[], f: BonusFilter): BonusResource[] {
  return items.filter(
    (b) =>
      (!f.topic || b.topic === f.topic) &&
      (!f.format || b.format === f.format) &&
      (!f.length || lengthBucket(b.estimatedMinutes) === f.length) &&
      (!f.hideDone || !b.done) &&
      matches(f.query ?? '', [b.title, b.publisher, b.description, b.topic, b.format]),
  );
}

/** Group by topic, keeping first-seen topic order. */
export function groupByTopic(items: BonusResource[]): Array<[string, BonusResource[]]> {
  const m = new Map<string, BonusResource[]>();
  for (const b of items) {
    const k = b.topic || 'Divers';
    m.set(k, [...(m.get(k) ?? []), b]);
  }
  return [...m.entries()];
}

// ---------- Garde-Manger ----------

export interface VocabFilter {
  query?: string;
  status?: VocabStatus | null;
  kind?: VocabKind | null;
}

export function filterVocab(items: VocabItem[], f: VocabFilter): VocabItem[] {
  return items.filter(
    (v) =>
      (!f.status || v.status === f.status) &&
      (!f.kind || (v.kind ?? guessKind(v.term)) === f.kind) &&
      matches(f.query ?? '', [v.term, v.meaning, v.example, v.source, v.notes]),
  );
}

/** Best guess when the learner didn't pick a type: one word = mot, a sentence = phrase, else expression. */
export function guessKind(term: string): VocabKind {
  const t = term.trim();
  if (!t.includes(' ')) return 'mot';
  if (/[.!?]$/.test(t) && t.split(' ').length >= 6) return 'phrase';
  return 'expression';
}
