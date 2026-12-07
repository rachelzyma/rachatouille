// Rachatouille data model.
// Plan shapes mirror the Mon Français JSON contract (schemaVersion 1.0.0).
// Unknown fields are preserved via index signatures so import/export never drops data.

export const SCHEMA_VERSION = '1.0.0';
export const BACKUP_KIND = 'rachatouille-backup';

export type ActivityStatus = 'not_started' | 'done' | 'skipped';

export interface PlanResource {
  title: string;
  publisher?: string;
  url?: string;
  language?: string;
  availabilityNote?: string;
  [key: string]: unknown;
}

export interface PlanActivity {
  activityId: string;
  type: string; // listening | video | speaking | deep-session | reflection | reading | ...
  title: string;
  isCore: boolean;
  estimatedMinutes: number;
  resource: PlanResource;
  instructions: string;
  reflectionPrompt?: string;
  optionalExtensions?: string[];
  skillFocus?: string[];
  status?: ActivityStatus;
  [key: string]: unknown;
}

export interface PlanDay {
  dayId: string;
  label: string;
  date?: string | null;
  motDuJour?: PlanVocabItem; // curated daily word, shown on the welcome screen
  expressionDuJour?: PlanVocabItem; // curated daily expression, shown on the welcome screen
  activities: PlanActivity[];
  [key: string]: unknown;
}

/** Vocabulary proposed by a weekly plan. The app assigns its own id and mastery status. */
export interface PlanVocabItem {
  term: string;
  meaning?: string;
  example?: string;
  source?: string;
  notes?: string;
  kind?: VocabKind;
}

export interface Plan {
  schemaVersion: string;
  planId: string;
  title: string;
  language?: string;
  level?: string;
  dateRange?: {
    startDate: string | null;
    endDate: string | null;
    dateMode?: string;
    [key: string]: unknown;
  };
  estimatedDailyMinutes?: string | number;
  deepSessionMinutes?: number;
  theme?: string;
  learningObjectives?: string[];
  learnerSnapshot?: LearnerSnapshot;
  vocabItems?: PlanVocabItem[]; // imported into the Garde-Manger; matching terms are updated, not duplicated
  days: PlanDay[];
  [key: string]: unknown;
}

export type Enjoyment = 'aime' | 'neutre' | 'pas_aime';
export type Difficulty = 'trop_facile' | 'juste_bien' | 'trop_difficile';

export interface ActivityFeedback {
  enjoyment?: Enjoyment;
  difficulty?: Difficulty;
  note?: string;
  submittedAt?: string; // ISO datetime
}

export interface ActivityProgress {
  status: ActivityStatus;
  minutesSpent?: number;
  completedAt?: string; // ISO datetime
  completedOn?: string; // YYYY-MM-DD local date
  feedback?: ActivityFeedback;
}

export type VocabStatus = 'a_pratiquer' | 'utilise' | 'maitrise';
export type VocabKind = 'mot' | 'expression' | 'tournure' | 'phrase';

export interface VocabItem {
  id: string;
  term: string;
  meaning?: string;
  example?: string;
  source?: string;
  notes?: string;
  kind?: VocabKind;
  status: VocabStatus;
  createdAt: string; // ISO datetime
  updatedAt?: string; // ISO datetime of the last edit / status change
}

export type InterestKind = 'interet' | 'a_eviter';

export interface Interest {
  id: string;
  text: string;
  kind: InterestKind;
  createdAt: string;
}

export interface Note {
  id: string;
  text: string;
  createdAt: string;
}

export interface BonusResource {
  id: string;
  title: string;
  publisher?: string;
  url: string;
  description?: string;
  topic: string;
  format: string; // vidéo | podcast | catalogue | article
  estimatedMinutes?: number;
  addedAt: string;
  done?: boolean;
}

export type Workload = 'plus_leger' | 'pareil' | 'plus_costaud';

/** Answers to the Sunday weekly review (bilan du dimanche), one per plan. */
export interface WeeklyReview {
  planId: string;
  updatedAt: string; // ISO datetime
  workload?: Workload;
  answers: Record<string, string>; // question id -> free text (see REVIEW_QUESTIONS)
}

/**
 * Qualitative speaking assessment (from ChatGPT conversations or a structured diagnostic).
 * Deliberately no scores: the brief warns against invented numeric precision.
 */
export type AssessmentLevel = 'point fort' | 'en progrès' | 'priorité';
export const ASSESSMENT_LEVELS: AssessmentLevel[] = ['point fort', 'en progrès', 'priorité'];
export type AssessmentSource = 'chatgpt' | 'diagnostic';

export interface AssessmentDimension {
  observation: string;
  level?: AssessmentLevel;
}

export interface Assessment {
  id: string;
  date: string; // YYYY-MM-DD
  source: AssessmentSource;
  focusAreas: string[]; // the 2–4 current priorities
  dimensions: Record<string, AssessmentDimension>; // e.g. "fluidité", "grammaire"
  notes?: string;
  planId?: string; // set when it arrived as a plan's learnerSnapshot
}

/** `learnerSnapshot` in a plan JSON: an assessment without app-assigned fields. */
export type LearnerSnapshot = Partial<Omit<Assessment, 'id' | 'planId'>>;

export interface AppSettings {
  createdAt: string;
  lastWelcomeDate?: string; // YYYY-MM-DD of the last time the welcome page was dismissed
  lastBackupAt?: string; // ISO datetime of the last full JSON backup export
}

export interface AppState {
  schemaVersion: string;
  profile: Record<string, unknown>;
  preferences: Record<string, unknown>;
  plans: Plan[];
  activePlanId: string | null;
  progress: Record<string, ActivityProgress>; // keyed by `${planId}::${activityId}`
  studyDays: Record<string, number>; // YYYY-MM-DD -> minutes logged that day
  vocab: VocabItem[];
  interests: Interest[];
  notes: Note[];
  bonus: BonusResource[];
  reviews: Record<string, WeeklyReview>; // keyed by planId
  assessments: Assessment[]; // oldest first
  settings: AppSettings;
  [key: string]: unknown;
}

export interface Citation {
  id: number;
  citation: string;
  auteur: string;
  theme: string;
}

/** A plan day resolved against the calendar. */
export interface ResolvedDay {
  planId: string;
  day: PlanDay;
  index: number; // 0-based index in plan
  date: string; // YYYY-MM-DD
}
