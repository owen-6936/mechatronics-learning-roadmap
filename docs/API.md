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
| `GET` | `/api/profile/export` | Exports portable v1 JSON backup (`profile`, all `userProgress`, `engineeringLogs`, and recent `reviewLogs`). |
| `POST` | `/api/profile/import` | Validates `BenchBackupSchema` (`schemaVersion: 1`) and restores profile, progress nodes, and engineering logs idempotently. |
| `GET` | `/api/profile/timeline` | Returns chronological CMI and 5-pillar historical scores from `review_logs` appended with the live snapshot. |
| `GET` | `/api/inventory/catalog` | Returns all 22 curriculum `STARTER_PARTS_CATALOG` SKUs. |
| `PUT` | `/api/profile/inventory` | Replaces `profile.inventory` and returns per-node `readinessSummary` (`bench_ready` vs `virtual_sandbox`). |
| `POST` | `/api/sprints/start` | Body `{ domain, durationDays? }`. Activates a 7-day Focused Sprint with Decay Shield. |
| `POST` | `/api/sprints/cancel` | Cancels the active Focused Sprint. |

---

## Curriculum & Node Workspace

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/curriculum` | Returns `phases`, all 30 enriched `nodes` (progress, live FSRS retrievability, BOM status, sprint flag), `masterySnapshot`, and `sprintQueue`. |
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
| `POST` | `/api/tests/:nodeId/cpp` | Compiles and tests C++ firmware fixes inside isolated `mechatronics-cpp-grader:latest` Docker `g++` container. |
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
