---
trigger: glob
globs: "src/parser/**/*.ts, src/storage/**/*.ts, src/store/**/*.ts"
---

# Parser, Storage & Workspace Store Rules

- **Canonical Raw Source**: In `src/storage/documents.ts`, `DocumentRecord.source` is the canonical source of truth. Never persist derived parse trees; re-derive via `parseResume()` so parser upgrades apply automatically.
- **Repository Boundary**: UI components and `src/store/` must only talk to `DocumentRepository`. Any cloud/database backend (Postgres, SQLite, API sync) must implement `DocumentRepository` and pass the same contract tests as `indexed-db.ts` and `memory.ts`.
- **Lenient Reads & Migrations**: Keep `sanitizeRecord()` tolerant of older stored records and append versioned steps to `MIGRATIONS` when changing IndexedDB schema.
- **Pure Parser Discipline**: Keep `src/parser/` deterministic with zero side effects, zero DOM globals, and strong TypeScript types. Add unit tests for new format heuristics, taxonomy aliases, or normalization edge cases.
- **Graceful Degradation**: Storage failures (blocked IndexedDB, offline cloud sync, unload aborts) must degrade cleanly via `memory.ts` / `recovery.ts` without hanging the workspace UI.
