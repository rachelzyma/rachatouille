# Rachatouille

A private, mobile-first Progressive Web App for a personal French immersion programme (product brief: *Mon Français*, see `attached_assets/starter-pack/01_CONTEXTE_COMPLET_MON_FRANCAIS.md`, which is the source of truth).

- **Les Petits Plaisirs**: today's plan with French instructions, direct links, completion, minutes spent and feedback. Swipe between days.
- **La Carte des Desserts**: bonus resources for spare time.
- **L'Addition**: progress (time, completed activities, croissant streak, feedback trends).
- **Mon Carnet**: the Garde-Manger (vocabulary), interests, topics to avoid, notes, and **Mes données** (JSON import/export, ChatGPT summary).
- **Welcome page**: shown on the first open of each day, with the quote of the day (`src/data/citations.json`, chosen by date), the mot du jour (from the Garde-Manger) and the croissant streak.

## Stack

React 19 + TypeScript + Vite + Tailwind. No backend, no accounts, no API keys, no analytics. All data is stored **on the device** in IndexedDB (`src/lib/idb.ts`). A service worker (`public/sw.js`, production builds only) provides the offline shell.

## Run locally

This app lives in a pnpm workspace. From the repository root:

```bash
pnpm install
pnpm --filter @workspace/rachatouille run dev       # http://localhost:5173
pnpm --filter @workspace/rachatouille run test      # import/export acceptance tests
pnpm --filter @workspace/rachatouille run typecheck
pnpm --filter @workspace/rachatouille run build     # static files in artifacts/rachatouille/dist/public
```

`PORT` and `BASE_PATH` env vars are optional (defaults: `5173` and `/`).

## Deploy privately (no Replit needed)

1. Push the repo to a **private** GitHub repository.
2. Cloudflare Pages → connect the repo. Build command: `pnpm install && pnpm --filter @workspace/rachatouille run build`. Output directory: `artifacts/rachatouille/dist/public`.
3. Protect the site with **Cloudflare Access** (Zero Trust → Access → Application → allow only your email). An obscure URL alone is not privacy.
4. On iPhone: open the site in Safari → Share → **Sur l'écran d'accueil**.

## Data, backups and the ChatGPT loop

- Data never leaves the phone. Clearing Safari website data erases it, so export backups regularly (**Mon Carnet → Mes données → Exporter mes données JSON**).
- Weekly loop: export **Bilan pour ChatGPT** (Markdown) → paste into your ChatGPT conversation → ask for next week's plan as JSON following `docs/SCHEMA.md` → **Importer un plan JSON**.

## Code map

| Path | Purpose |
|---|---|
| `src/lib/types.ts` | Data model (plan JSON contract + app state) |
| `src/lib/store.ts` | State store, IndexedDB persistence, all mutations (`actions`) |
| `src/lib/daily.ts` | Quote of the day, mot du jour, croissant streak, plan-day/calendar mapping |
| `src/lib/importExport.ts` | Validation, plan import (no duplicates), full backup, Markdown summary |
| `src/lib/seed.ts` | Starter content (week-1 plan, starter vocabulary, bonus links) |
| `src/data/` | `plan-semaine-1.json`, `profil-seed.json`, `citations.json` |
| `tests/` | Acceptance tests (node:test via tsx) |
| `docs/SCHEMA.md` | JSON schema for plans and backups |
