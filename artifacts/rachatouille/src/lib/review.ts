// The Sunday weekly review (bilan du dimanche). Questions follow section 7 of the brief.
import type { Workload } from './types';

export interface ReviewQuestion {
  id: string;
  label: string; // shown in the app and used as the Markdown heading
  placeholder: string;
}

export const REVIEW_QUESTIONS: ReviewQuestion[] = [
  { id: 'enjoyedMost', label: 'Ce que j’ai le plus aimé, et pourquoi', placeholder: 'Le reportage sur le datacenter : une vraie histoire, des gens…' },
  { id: 'enjoyedLeast', label: 'Ce que j’ai le moins aimé, et pourquoi', placeholder: 'La vidéo était trop technique…' },
  { id: 'partial', label: 'Ce que j’ai fait à moitié, déplacé ou laissé de côté', placeholder: 'J’ai écouté la moitié du podcast mercredi…' },
  { id: 'difficulty', label: 'Ce qui m’a semblé trop facile ou trop difficile', placeholder: 'Les accents du Sud, le débit des débats…' },
  { id: 'speaking', label: 'Mes occasions de parler français, et comment je les ai vécues', placeholder: 'Une conversation avec ChatGPT, un appel…' },
  { id: 'speakingFocus', label: 'Ce que je veux travailler à l’oral', placeholder: 'Le subjonctif, nuancer une opinion, les liaisons…' },
  { id: 'moreOf', label: 'J’en veux plus', placeholder: 'Podcasts narratifs, sujets business…' },
  { id: 'lessOf', label: 'J’en veux moins', placeholder: 'Vidéos longues, débats…' },
  { id: 'nextTopics', label: 'Sujets ou formats à explorer', placeholder: 'Le luxe, l’histoire de Paris, une série…' },
  { id: 'nextSchedule', label: 'Ma semaine prochaine : horaires et contraintes', placeholder: 'Pas de trajet jeudi, week-end chez mes parents…' },
];

export const WORKLOAD_LABEL: Record<Workload, string> = {
  plus_leger: 'Plus léger',
  pareil: 'Pareil',
  plus_costaud: 'Plus costaud',
};
