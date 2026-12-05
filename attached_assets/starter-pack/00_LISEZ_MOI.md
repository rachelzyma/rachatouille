# Mon Français — Starter Pack v2

## Files
1. `01_CONTEXTE_COMPLET_MON_FRANCAIS.md` — canonical, detailed learner context and product requirements.
2. `02_PLAN_SEMAINE_1_COMPLET.md` — complete human-readable first-week plan, including all instructions and optional activities.
3. `03_PLAN_SEMAINE_1_IMPORTABLE.json` — structured first-week plan for the app's JSON import feature.
4. `04_PROFIL_ET_PREFERENCES_SEED.json` — learner profile and preferences seed data.
5. `05_PROMPT_DE_CONSTRUCTION_REPLIT.txt` — build prompt for Replit.

## Start here
Upload all five files to your Replit project and give Replit the build prompt. Treat the context file as canonical.

## Important about the example plan
The first-week plan uses relative days (Jour 1–Jour 7), so it can be started whenever you are ready. Resource pages were checked while preparing this pack, but podcast catalog pages can reorder episodes and streaming availability may vary by country or over time. For the France Culture episode, use the exact episode title shown in the plan to locate it on the linked podcast page if it is no longer the latest item.

## JSON is mandatory
The app must support both:
- Importing a weekly plan from a `.json` file.
- Exporting a complete backup of all app data to a `.json` file and re-importing it.

The supplied `03_PLAN_SEMAINE_1_IMPORTABLE.json` is the first import test fixture. The app is not complete if either import or export is missing.
