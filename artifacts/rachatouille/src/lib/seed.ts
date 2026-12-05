import planSemaine1 from '@/data/plan-semaine-1.json';
import profilSeed from '@/data/profil-seed.json';
import { SCHEMA_VERSION, type AppState, type BonusResource, type Plan, type VocabItem } from './types';
import { toDateKey } from './dates';

/** Bonus library seeded only with resources named in the starter pack (no invented links). */
function seedBonus(now: string): BonusResource[] {
  return [
    {
      id: 'bonus-medicaments-dessous-des-cartes',
      title: 'Médicaments : un marché mondial — Le Dessous des cartes',
      publisher: 'TV5MONDE+',
      url: 'https://www.tv5mondeplus.com/fr/info-et-societe/enquetes-et-reportages/le-dessous-des-cartes',
      description:
        'Un décryptage court sur la fabrication mondiale des médicaments et les enjeux de souveraineté sanitaire.',
      topic: 'Géopolitique & économie',
      format: 'vidéo',
      addedAt: now,
    },
    {
      id: 'bonus-arte-regards',
      title: 'ARTE Regards',
      publisher: 'ARTE',
      url: 'https://www.arte.tv/fr/videos/RC-013956/arte-regards',
      description:
        'Reportages d’environ 30 minutes sur des réalités européennes. Privilégie un reportage avec une histoire et des personnes clairement identifiables.',
      topic: 'Société & reportage',
      format: 'vidéo',
      estimatedMinutes: 30,
      addedAt: now,
    },
    {
      id: 'bonus-dessous-des-cartes-catalogue',
      title: 'Le Dessous des cartes — catalogue',
      publisher: 'ARTE',
      url: 'https://www.arte.tv/fr/videos/RC-014036/le-dessous-des-cartes/',
      description: 'Catalogue de décryptages courts (environ 12–15 minutes) sur la géopolitique et l’économie.',
      topic: 'Géopolitique & économie',
      format: 'catalogue',
      estimatedMinutes: 13,
      addedAt: now,
    },
    {
      id: 'bonus-les-pieds-sur-terre',
      title: 'Les Pieds sur terre — France Culture',
      publisher: 'France Culture',
      url: 'https://podcasts.apple.com/ca/podcast/les-pieds-sur-terre/id160879442',
      description: 'Reportages sonores narratifs : des personnes réelles racontent leur histoire, sans commentaire.',
      topic: 'Société & reportage',
      format: 'podcast',
      estimatedMinutes: 30,
      addedAt: now,
    },
  ];
}

/** Starter Garde-Manger: expressions taken from the week-1 plan, so Mot du jour has something on day one. */
function seedVocab(now: string): VocabItem[] {
  const items: Array<[string, string]> = [
    ['Il serait réducteur de penser que…', 'Pour nuancer une idée trop simple.'],
    ['Cela dit…', 'Pour introduire une réserve.'],
    ['Ce qui me semble déterminant, c’est…', 'Pour mettre en avant l’argument principal.'],
    ['Encore faut-il que…', 'Pour poser une condition, souvent avec scepticisme.'],
    ['Il n’en reste pas moins que…', 'Pour maintenir un point malgré une concession.'],
    ['la souveraineté numérique', 'Capacité d’un pays à maîtriser ses infrastructures et données numériques.'],
  ];
  return items.map(([term, meaning], i) => ({
    id: `seed-vocab-${i + 1}`,
    term,
    meaning,
    source: 'Semaine 1',
    status: 'a_pratiquer' as const,
    createdAt: now,
  }));
}

/** Relative plans (no startDate) start on the day the app is first opened. */
export function anchorPlan(plan: Plan, startKey: string): Plan {
  if (plan.dateRange?.startDate) return plan;
  return {
    ...plan,
    dateRange: {
      endDate: null,
      ...(plan.dateRange ?? {}),
      startDate: startKey,
      dateMode: plan.dateRange?.dateMode ?? 'relative',
    },
  };
}

export function createInitialState(): AppState {
  const now = new Date().toISOString();
  const today = toDateKey();
  const plan = anchorPlan(structuredClone(planSemaine1) as unknown as Plan, today);
  const seed = structuredClone(profilSeed) as Record<string, unknown>;
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: (seed.profile as Record<string, unknown>) ?? {},
    preferences: (seed.preferences as Record<string, unknown>) ?? {},
    plans: [plan],
    activePlanId: plan.planId,
    progress: {},
    studyDays: {},
    vocab: seedVocab(now),
    interests: [],
    notes: [],
    bonus: seedBonus(now),
    reviews: {},
    assessments: [],
    settings: { createdAt: now },
  };
}
