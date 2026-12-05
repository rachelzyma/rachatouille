# Rachatouille

A private, mobile-first French immersion PWA (product brief "Mon Français") with a cottagecore welcome page, today's learning plan, bonus resources, progress and a vocabulary pantry. Everything is in French.

## Run & Operate

- Web app workflow: `artifacts/rachatouille: web` (preview path `/`)
- `pnpm --filter @workspace/rachatouille run test` — node:test suites in `tests/` (persistence, activity skip, search, vocab/interests, progress, backup round-trip, import/export, Markdown bilan)
- `pnpm --filter @workspace/rachatouille run typecheck`
- The shared API server and database are unused by this app (local-first, no backend).

## Stack

- React + TypeScript + Vite + Tailwind, wouter, framer-motion
- Persistence: IndexedDB (single AppState document), no accounts, no cloud
- PWA: `public/manifest.webmanifest`, `public/sw.js` (registered in production builds only)

## Where things live

- `artifacts/rachatouille/src/lib/` — data model, store/actions, daily logic (quote, mot du jour, streak), import/export
- `artifacts/rachatouille/src/data/` — seed plan, profile, citations
- `artifacts/rachatouille/docs/SCHEMA.md` — JSON contract; `README.md` — portable run/deploy notes
- `attached_assets/starter-pack/` — original brief (01 is canonical), plan, profile, build prompt

## Architecture decisions

- Local-first, no backend: the brief requires the app to keep working after Replit access ends and to be portable to a static host (Cloudflare Pages + Access).
- Same `planId` on import replaces the plan (never duplicates); progress kept for activity IDs that still exist.
- Streak days are recomputed from completed activities so un-checking an activity also updates the streak.
- vite.config defaults PORT/BASE_PATH so it builds outside Replit.

## Product

- Tabs: Les Petits Plaisirs (today), La Carte des Desserts (bonus), L'Addition (progress), Mon Carnet (Garde-Manger, interests, notes, Mes données).
- Daily welcome page: quote of the day by date, mot du jour from the Garde-Manger, croissant streak.
- Activities can be done, skipped without penalty ("Passer pour cette fois"), and rated; L'Addition is computed only from logged data (`src/lib/progress.ts`).
- Speaking assessments: plans may carry a qualitative `learnerSnapshot` (no scores), saved to `assessments`; L'Addition shows "Mes priorités du moment"; the bilan includes the last 3.
- If saved data can't be read at startup, the store goes read-only (never writes starter content over real data).
- Feedback chips/notes save on every tap; the panel opens automatically after "Terminé". Backup reminder uses `settings.lastBackupAt`.
- Weekly review (Mes données) + Markdown bilan for ChatGPT (`src/lib/markdown.ts`) carry everything needed for the next plan, including a new unique planId and a JSON template. Plans may add `bonusResources` to the Desserts.

## User preferences

- App name Rachatouille; tab names exactly as above; all-French UI (Terminé, Suivant, Envoyer).
- Visual: cute, colourful, whimsical cottagecore + premium editorial; legible medium-weight serif fonts (Lora for display); pastel palette; backgrounds pretty but not distracting.
- Decorative drawings/icons must be flowers or French/Parisian things (Eiffel Tower, macaron, croissant, beret, bistro chair) — no leaves or branches. Functional UI icons are fine.
- Welcome page has no "Suivant" button, only the small animated "glisse vers le haut".
- Croissant streak ("7 croissants d'affilée !") instead of flames — user explicitly overrides the brief's no-streak guidance.
- No paid APIs, no external AI APIs, no Replit-only functionality.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
