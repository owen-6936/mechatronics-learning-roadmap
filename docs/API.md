# REST API Reference

Base URL (local dev): `http://localhost:4000` (proxied from Vite at `/api/*`).
All `/api/*` endpoints except `/api/health` and `/api/auth/login` require a valid `HttpOnly` JWT cookie (`mechatronics_session`).

---

## Health & Authentication

| Method | Path | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | Public | Pings MongoDB (`{ ok: true, db: "connected" }`). |
| `POST` | `/api/auth/login` | Public | Body `{ password }`. Verifies against `APP_PASSWORD_HASH` (scrypt) or dev `APP_PASSWORD`; sets `HttpOnly` cookie. |
| `POST` | `/api/auth/logout` | Public | Clears `mechatronics_session` cookie. |
| `GET` | `/api/auth/me` | Required | Confirms active single-user session (`{ authenticated: true, userId: "solo_profile" }`). |

---

## Profile, Inventory & Focused Sprints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/profile` | Recomputes and returns `solo_profile` with live `masterySnapshot`. |
| `PATCH` | `/api/profile` | Updates `displayName`, `targetDreamProjects`, or `settings` (`preferredFramework`, `hardwareAccessMode`, `dailyGoalMinutes`, `studyWindow`, `hintAggressiveness`). |
| `GET` | `/api/profile/export` | Exports portable v1 JSON backup (`profile`, all `userProgress`, `engineeringLogs`, recent `reviewLogs`, plus live `curriculumNodes`, `curriculumPhases`, and `partsCatalog`). |
| `POST` | `/api/profile/import` | Validates `BenchBackupSchema` (`schemaVersion: 1`) and restores profile, progress nodes, engineering logs, and optional CMS curriculum collections idempotently. |
| `GET` | `/api/profile/timeline` | Returns chronological CMI and 5-pillar historical scores from `review_logs` appended with the live snapshot. |
| `GET` | `/api/inventory/catalog` | Returns hardware BOM catalog SKUs stored in MongoDB `parts_catalog`. |
| `PUT` | `/api/profile/inventory` | Replaces `profile.inventory`, recomputes snapshot, and returns `{ inventory, readinessSummary, profile }`. |
| `POST` | `/api/sprints/start` | Body `{ domain, durationDays? }`. Activates a 7-day Focused Sprint with Decay Shield. |
| `POST` | `/api/sprints/cancel` | Cancels the active Focused Sprint. |

---

## Curriculum & Node Workspace

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/curriculum` | Returns `phases`, all 34 enriched `nodes` (progress, live FSRS retrievability, BOM status, sprint flag), `masterySnapshot`, and `sprintQueue`. |
| `GET` | `/api/curriculum/:nodeId` | Returns detailed node definition, progress, prerequisite statuses, and BOM readiness. |
| `PATCH` | `/api/progress/:nodeId/notes` | Body `{ notes }`. Saves persistent engineering notes on a node. |
| `POST` | `/api/progress/:nodeId/preflight` | Body `{ checkedIds }`. Validates all `preFlightSafetyChecks` on high-current nodes and marks `preFlightCompleted: true`. |

---

## 5-Tier Testing Engine & Penalties (Milestone 3)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/tests/:nodeId/session?mode=standard\|hardcore` | Returns drill questions, schematic audit hotspots, C++ challenge, virtual lab config, Feynman rubric, and active retake lock. |
| `POST` | `/api/tests/:nodeId/concept` | Grades standard or timed Hardcore concept/numeric drills; applies Magic Smoke / failure rollback / Retake Lock. |
| `POST` | `/api/tests/:nodeId/schematic` | Grades interactive SVG schematic audit; enforces Instant-Fail Magic Smoke (`0%`) if safety-critical fault missed. |
| `POST` | `/api/tests/:nodeId/cpp` | Compiles and tests C++ firmware fixes inside isolated `mechatronics-cpp-grader:latest` Docker `g++` container or native `g++` sandbox fallback on Render. |
| `POST` | `/api/tests/:nodeId/virtual-lab` | Verifies Wokwi serial output + `diagram.json` parts/connections or simulator deliverable checklist. |
| `POST` | `/api/tests/:nodeId/feynman` | Evaluates 2–3 sentence explanation deterministically against node rubric (`feynmanPassed` -> `mastered`). |
| `POST` | `/api/tests/:nodeId/remedial` | Submits targeted remedial drill; 3 passes unlock Zero-Spam Retake Lock early. |
| `POST` | `/api/tests/:nodeId/hil-proof` | Multipart Bench Proof upload (`files`, `voltageV`, `currentA`, `temperatureC`, `summary`), gated by Pre-Flight checks. |
| `GET` | `/api/tests/:nodeId/attempts` | Returns last 20 test attempts for `nodeId`. |

---

## FSRS Revision Hub & Engineering Log (Milestone 3)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/reviews/queue` | Returns due FSRS cards (respecting Focused Sprint Decay Shield) and 60/40 Debt Gate status. |
| `POST` | `/api/reviews/:nodeId` | Applies FSRS rating (`1=Again..4=Easy`), appends immutable `review_logs` entry, updates streak & snapshot. |
| `GET` | `/api/reviews/warmup` | Returns 3 weakness-driven warmup drills from failed `mistakeTags` and overdue cards. |
| `GET` | `/api/reviews/mixed-signal` | Generates a 10-minute cross-phase interleaved drill. |
| `GET` / `POST` / `DELETE` | `/api/logs`, `/api/logs/:logId` | Lists, creates (JSON or multipart), and deletes Personal Engineering Log entries. |
| `GET` | `/api/media/:filename` | Auth-protected stream for uploaded Bench Proof attachments. |

---

## Local AI Coaching & Offline Sync (Milestone 4)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/ai/status` | Non-blocking AI health check (`configuredProvider`, `activeProvider`, `localReachable`, `localModel`). |
| `POST` | `/api/ai/feynman/:nodeId` | Evaluates 2–3 sentence explanation via `AIProvider` (`local` LM Studio → `cloud` → `deterministic` fallback) with Zod validation. |
| `POST` | `/api/ai/triage` | Body `{ nodeId?, symptom, completedChecks, history? }`. Runs 4-step Socratic Root-Cause Triage (`ground` → `power` → `signal` → `firmware`). |
| `POST` | `/api/ai/mutate-problem` | Body `{ nodeId, seed }`. Re-skins engineering scenario while keeping numeric grading deterministic. |
| `POST` | `/api/ai/chat` | Context-aware AI Bench Copilot (`{ message, context, history? }`). Hydrates live CMI, lagging pillar, active node rubric/safety/missing BOM SKUs, and recent failed `mistakeTags` to return grounded guidance + tailored follow-up prompts. |
| `POST` | `/api/sync/batch` | Idempotent offline queue processor (`review_submission`, `note_update`, `preflight_complete`) deduplicated by `clientEventId`. |

---

## Curriculum & Resource Management System (CMS)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/manage/curriculum` | Returns `{ phases, nodes, parts }` directly from MongoDB (`curriculum_phases`, `curriculum_nodes`, `parts_catalog`). |
| `PUT` | `/api/manage/nodes/:nodeId` | Validates `CurriculumNodeSchema`, saves updated study module, resources, rubric, and weights to MongoDB, and recomputes `masterySnapshot`. |
| `POST` | `/api/manage/nodes` | Creates a new curriculum module in `curriculum_nodes` and initializes matching `user_progress`. |
| `DELETE` | `/api/manage/nodes/:nodeId` | Removes a curriculum node, deletes its `user_progress`, and prunes it from downstream `prerequisites`. |
| `PUT` | `/api/manage/phases/:phase` | Updates Phase `0..7` metadata (`title`, `subtitle`, `goal`, `targetHoursRange`, `hardwareModeLabel`, `unlocksSummary`). |
| `PUT` | `/api/manage/parts/:sku` | Upserts a hardware part into MongoDB `parts_catalog`. |
| `DELETE` | `/api/manage/parts/:sku` | Removes a hardware part from MongoDB `parts_catalog`. |
| `POST` | `/api/manage/reset-defaults` | Restores the built-in 34 modules, 8 phases, and 24 parts without erasing user progress, inventory, or notes. |
