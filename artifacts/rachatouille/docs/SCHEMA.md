# Rachatouille JSON schema (schemaVersion 1.x)

All dates are ISO 8601 (`YYYY-MM-DD` for days, full timestamps for events). Durations are in minutes. Language codes are explicit (`fr-FR`). Unknown fields are preserved on import and export.

## Weekly plan (import file)

Reference fixture: `src/data/plan-semaine-1.json`.

```jsonc
{
  "schemaVersion": "1.0.0",            // required, must start with "1."
  "planId": "mon-francais-week-2",     // required, stable. Same planId = replaces that plan (no duplicates)
  "title": "Semaine 2 — …",            // required
  "language": "fr-FR",
  "level": "B2 conversationnel, progression vers C1",
  "dateRange": {
    "startDate": "2026-12-07",         // or null: the import screen asks for the first day (default: next Monday)
    "endDate": "2026-12-13",           // or null
    "dateMode": "absolute"             // "absolute" | "relative"
  },
  "estimatedDailyMinutes": "20–30",
  "deepSessionMinutes": 60,
  "theme": "…",
  "learningObjectives": ["…"],
  "vocabItems": [                      // optional: imported automatically into the Garde-Manger
    {
      "term": "mettre les bouchées doubles", // required
      "meaning": "Accélérer ses efforts, travailler plus intensément.",
      "example": "Avant son départ à Paris, elle met les bouchées doubles en français.",
      "source": "Histoire d'entreprises — épisode Google",
      "notes": "À réutiliser à l'oral.",
      "kind": "expression"             // mot | expression | tournure | phrase
    }
  ],
  "learnerSnapshot": {                 // optional but asked for every week: ChatGPT's qualitative point on speaking
    "date": "2026-12-06",              // optional, defaults to the import day
    "source": "chatgpt",               // "chatgpt" | "diagnostic"
    "focusAreas": ["Subjonctif après « il faut que »", "Nuancer une opinion"],
    "dimensions": {                    // free names; the profile's assessmentDimensions are suggested
      "fluidité":  { "observation": "…", "level": "point fort" },   // level: "point fort" | "en progrès" | "priorité" (optional)
      "grammaire": { "observation": "…", "level": "priorité" }
    },
    "notes": "Prononciation non évaluée (texte seulement)."   // no numeric scores: the brief warns against invented precision
  },
  "days": [                            // required, at least one
    {
      "dayId": "day-1",                // required, unique in the plan
      "label": "Jour 1",               // required
      "date": null,                    // optional explicit date; otherwise startDate + index
      "motDuJour": {                    // optional: curated for this specific day
        "term": "un mot précis",
        "meaning": "Son sens en contexte.",
        "example": "Une phrase naturelle.",
        "kind": "mot"
      },
      "expressionDuJour": {             // optional: curated expression for this specific day
        "term": "tirer son épingle du jeu",
        "meaning": "Réussir à se distinguer dans une situation difficile.",
        "example": "Malgré les difficultés, elle a su tirer son épingle du jeu.",
        "kind": "expression"
      },
      "activities": [
        {
          "activityId": "w2-day-1-core", // required, unique in the plan, stable across re-imports
          "type": "listening",           // listening | video | reading | speaking | deep-session | reflection
          "title": "…",                  // required
          "isCore": true,                // required: true = Essentiel, false = En plus
          "estimatedMinutes": 30,        // required
          "resource": {
            "title": "…",                // required
            "publisher": "France Culture",
            "url": "https://…",          // "" when there is no link
            "language": "fr-FR",
            "availabilityNote": "…"
          },
          "instructions": "…",           // required, in French
          "reflectionPrompt": "…",
          "optionalExtensions": ["…"],
          "skillFocus": ["compréhension orale"],
          "status": "not_started"
        }
      ]
    }
  ]
}
```

### vocabItems → Garde-Manger

On import, each item with a non-empty `term` in `vocabItems`, or in a day's `motDuJour` / `expressionDuJour`, is added to the Garde-Manger with status `a_pratiquer`. Terms are matched case-insensitively after whitespace normalization. If a term already exists, its id, creation date and learner status (`a_pratiquer`, `utilise` or `maitrise`) are preserved while the supplied meaning, example, source, notes and kind are refreshed. Duplicate terms inside one plan are imported only once. Re-importing a plan is safe: it does not create duplicate vocabulary entries. The import preview displays the number of unique vocabulary entries in the plan. On the welcome screen, the app shows the active plan day's custom `motDuJour` and `expressionDuJour`; if no custom mot is supplied, it falls back to the existing Garde-Manger rotation. The expression card appears only when the active day has a custom expression.

### learnerSnapshot → assessments

On import, a usable `learnerSnapshot` is saved in `assessments` with id `<planId>-snapshot` (re-importing the same plan replaces it). Dimensions without an observation and unknown `level` values are dropped. L'Addition shows the latest focus areas ("Mes priorités du moment"), and the ChatGPT bilan includes the last three snapshots so progress can be compared over time.

### Optional: bonus resources in a plan

A plan may include `"bonusResources": [{ "title", "url", "publisher"?, "description"?, "topic"?, "format"?, "estimatedMinutes"? }]`.
On import, entries with a title and an http(s) URL are added to La Carte des Desserts. URLs already on the menu are skipped.

## Weekly review and the ChatGPT handoff

Mon Carnet → Mes données → « Mon bilan de la semaine » stores answers per plan in `reviews` (see below).
« Bilan pour ChatGPT » builds a Markdown file with the profile, schedule, each activity (resource, URL, planned vs actual minutes, status, feedback), highlights, the review, the last three speaking snapshots, vocabulary, interests, notes, bonus history, rules for the next plan, a new unique `planId`, and a JSON template (including `learnerSnapshot`). The sheet also reminds you to export a backup when the last one is 7+ days old. Paste it into ChatGPT, then import the JSON it returns.

## Full backup (export file)

```jsonc
{
  "kind": "rachatouille-backup",
  "schemaVersion": "1.0.0",
  "exportedAt": "2026-12-04T23:59:00.000Z",
  "app": "Rachatouille (Mon Français)",
  "data": {
    "schemaVersion": "1.0.0",
    "profile": { … },                 // from profil-seed.json
    "preferences": { … },
    "plans": [ /* plan objects as above */ ],
    "activePlanId": "…",
    "progress": {                     // key: "<planId>::<activityId>"
      "mon-francais-week-1-example::day-1-core": {
        "status": "done",             // not_started | done | skipped
        "minutesSpent": 28,
        "completedAt": "…", "completedOn": "2026-12-04",
        "feedback": { "enjoyment": "aime", "difficulty": "juste_bien", "note": "…", "submittedAt": "…" }
      }
    },
    "studyDays": { "2026-12-04": 28 }, // minutes per day; drives the croissant streak
    "vocab": [{ "id": "…", "term": "…", "meaning": "…", "example": "…", "source": "…", "notes": "…",
                "kind": "expression",          // optional: mot | expression | tournure | phrase
                "status": "a_pratiquer", "createdAt": "…", "updatedAt": "…" }],  // a_pratiquer | utilise | maitrise
    "reviews": {                       // weekly review, keyed by planId
      "mon-francais-week-1-example": { "planId": "…", "updatedAt": "…", "workload": "pareil", // plus_leger | pareil | plus_costaud
        "answers": { "enjoyedMost": "…", "enjoyedLeast": "…", "partial": "…", "difficulty": "…", "speaking": "…",
                     "speakingFocus": "…", "moreOf": "…", "lessOf": "…", "nextTopics": "…", "nextSchedule": "…" } }
    },
    "interests": [{ "id": "…", "text": "…", "kind": "interet", "createdAt": "…" }], // interet | a_eviter
    "notes": [{ "id": "…", "text": "…", "createdAt": "…" }],
    "bonus": [{ "id": "…", "title": "…", "publisher": "…", "url": "…", "description": "…",
                "topic": "…", "format": "vidéo", "estimatedMinutes": 13, "addedAt": "…", "done": false }],
    "assessments": [{ "id": "semaine-2-snapshot", "date": "2026-12-06", "source": "chatgpt", "planId": "semaine-2",
                      "focusAreas": ["…"], "dimensions": { "fluidité": { "observation": "…", "level": "point fort" } }, "notes": "…" }],
    "settings": { "createdAt": "…", "lastWelcomeDate": "2026-12-04", "lastBackupAt": "2026-12-06T23:10:00.000Z" }
  }
}
```

Importing a backup replaces all data on the device (the app asks for confirmation first).
