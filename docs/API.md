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

## Planned Endpoints (Milestones 3 & 4)

- `POST /api/tests/:nodeId/submit` — 5-Tier assessment grading (including Docker `g++` C++ sandbox & Wokwi verification)
- `POST /api/tests/:nodeId/hil-proof` — Multipart Bench Proof upload & Engineering Log creation
- `GET /api/reviews/warmup`, `GET /api/reviews/queue`, `POST /api/reviews/:nodeId`, `GET /api/reviews/mixed-signal` — FSRS review deck & warmups
- `POST /api/ai/feynman/:nodeId`, `POST /api/ai/triage`, `POST /api/ai/mutate-problem` — LM Studio local AI + deterministic fallback
- `POST /api/sync/batch` — Idempotent offline IndexedDB queue reconciliation
