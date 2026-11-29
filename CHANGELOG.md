# Changelog

All notable changes to the **ESP32-S3 Mechatronics Mastery** platform are documented in this file.

## [Unreleased]

### Added
- **3-Tier Assessment Difficulty (`Amateur` · `Pro +25%` · `Expert +50%`), Tiered Learning Resources & Progress Reset (`@mechatronics/domain`, `apps/api`, `apps/web`)**:
  - Added `DifficultyTierSchema` (`amateur`, `pro`, `expert`) and `ResourceTierSchema` (`essentials`, `extras`, `expert`) plus `defaultDifficultyTier`, `highestTierCleared`, and `quickReferenceTips` across schemas, seeds, and CMS forms.
  - Authored `AMATEUR_NODE_MCQS` (68 plain-English Essentials questions across all 34 modules), `AMATEUR_PHASE_MUTATION_BANK`, `quickReferenceTips` (concrete formulas & C++ syntax tips for every module), and tagged every curated video and reading as `essentials`, `extras`, or `expert`.
  - Extended `@mechatronics/domain` grading (`Amateur`: 75% pass, zero Magic Smoke lockout/rollback penalties; `Pro`: +25% XP multiplier; `Expert`: extra edge-case invariant check + 85% pass + 50% XP multiplier), incremental tier-upgrade XP bonuses in `testEngineService`, and difficulty selector UI in `AssessmentHub`, `LessonWorkspacePage` (tier filter pills + Quick Formula Reference), and `SettingsPage`.
  - Added `POST /api/profile/reset-progress` (`clearNotes`, `clearBuildLogs`, `resetInventory` options while keeping curriculum edits intact) with a two-step Danger Zone confirmation workflow in `SettingsPage`.
- **Milestone 9 — 34-Node Curriculum Upgrade, Thorough 5-Tier Assessments & Cloud C++ Grader Fallback (`@mechatronics/domain`, `apps/api`, `apps/web`)**:
  - Added 4 essential engineering modules: `node_p1_power_protection` (Reverse-Polarity, TVS ESD & Fusing), `node_p2_logic_analyzer_ota` (Logic Analyzer Protocol Decoding, Watchdogs & Signed OTA), `node_p3_dfm_tolerances` (DFM, Clearance Fits, Fasteners & Strain Relief), and `node_p4_sensor_calibration` (2-Point Calibration, IMU Bias/Scale & Ground Loops), plus 2 catalog parts (`logic_analyzer_24mhz`, `buck_converter_5v` → 24 total) and rebalanced 34-node weights (`Σ w_i = 100.0`).
  - Marked Phase 7 as an Optional Capstone Track (`isOptionalTrack: true`) in schemas, seeds, `SkillTreePage`, and `CurriculumManager`.
  - Replaced generic fallback assessments with custom per-node MCQs (68 across all 34 nodes), custom interactive SVG schematic audits (all 34 nodes), 10 C++ debug labs (adding `node_p2_peripherals`, `node_p4_sensor_calibration`, `node_p6_battery_bms`), and 14 parameterized numeric drills, with deterministic option shuffling, genuine Hardcore invariant questions, and real 3-option root-cause remedial drills.
  - Executed a full verified 34-module Resource Upgrade replacing dead/recycled links with 68 unique HTTP-200 YouTube engineering tutorials and 70+ deep-linked official datasheets, ESP-IDF references, FreeCAD/KiCad docs, and TI application notes.
  - Wired MongoDB-first `drillBank`, `schematicAudit`, and `cppChallenge` overrides across schemas, CMS editor, and `/api/tests/:nodeId/session`.
  - Installed `g++` + `/opt/grader/esp_mock.hpp` in `apps/api/Dockerfile` and added `validateSafeCppSubmission()` + `runCppInNativeSandbox()` fallback when Docker is unavailable on Render.
- **Git Flow & CI/CD Validation Fixes (`.github/workflows/ci.yml`, `.github/workflows/cd.yml`, `docs/CONTRIBUTING.md`)**:
  - Formalized `feat/*` / `fix/*` → `develop` → `release/v*` → CD deploy → `main` promotion workflow and removed invalid `secrets.*` expressions inside step `if:` conditions in `cd.yml`.
- **Installable Standalone PWA (`apps/web/public/`, `vite.config.ts`, `index.html`, `usePwaInstall`)**:
  - Generated custom high-DPI ESP32-S3 chip icons (`favicon.svg`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`), iOS standalone web-app meta tags, complete Web App Manifest, `no-cache` headers for `/sw.js` & `/manifest.webmanifest` in `vercel.json`, and an in-app **Install App** trigger in `AppShell`.
- **Hardened Release CD Workflow (`.github/workflows/cd.yml`)**:
  - Supports `release/v*` and `main` on manual dispatch, provisions `pnpm@12.18.0` + Node 24 for Vercel CLI monorepo builds, prints Render/Vercel deployment status & step summaries, warns when fallback Deploy Hooks are used on non-`main` branches, and syncs Render's tracked branch back to `main` after release promotion.
- **MongoDB Curriculum & Resource Management System (`/api/manage/*` + Settings Studio)**:
  - Destructured all 30 study modules (`curriculum_nodes`), 8 phases (`curriculum_phases`), and 22 parts (`parts_catalog`) cleanly into MongoDB as the live source of truth without altering any curriculum content.
  - Updated `seedDatabase()` to insert missing records only unless `forceReset: true` is passed, preventing restarts or re-seeds from overwriting user edits.
  - Added full CRUD routes (`GET/PUT/POST/DELETE` for modules, phases, catalog parts, plus non-destructive `reset-defaults`) and an interactive **Study Modules & Resources** + **Phases & Parts Catalog** management studio inside `SettingsPage` (`CurriculumManager`).
  - Extended portable JSON backups (`BenchBackupSchema`) to include custom curriculum nodes, phases, and parts catalog entries.
- **Mobile Responsiveness Overhaul (`360×800`+)**:
  - Updated `ModalDialog` (`max-h-[90svh]`, scrollable `overscroll-contain` body), `AppShell` narrow header truncation, `InventoryPage`, `EngineeringLogPage` (`min-w-0`), `DashboardPage`, `GrowthTimelineChart`, `HardwareBadgesShelf`, `RevisionHubPage`, `LessonWorkspacePage`, `AssessmentHub`, and `SettingsPage`.
  - Expanded Playwright E2E `mobile-chromium` (`360×800`) and `desktop-chromium` suites to enforce zero horizontal overflow across all 7 routes plus live MongoDB persistence tests.

### Fixed
- **Revision Hub Mixed-Signal Sprint Crash & Answer Persistence (`apps/api`, `apps/web`)**:
  - Added defensive `mistakeTags` guarantees in `GET /api/reviews/mixed-signal` and optional null-safe guarding in `RevisionHubPage.tsx` (fixing `TypeError: Cannot read properties of undefined (reading 'length')` when opening **10-Min Mixed-Signal Sprint**).
  - Added `POST /api/reviews/drill-attempt` and wired `Check Answer` in **5-Min Weakness Warmup** and **10-Min Mixed-Signal Sprint** to persist `test_attempts`, log FSRS transitions (`review_logs`), award XP idempotently, restore `savedAnswer` across reloads, and queue offline IndexedDB `review_submission` events cleanly when disconnected.
- **Cross-Origin Mutation & Persistence Bug (`CORS` + Cache + Inventory)**:
  - Explicitly enabled `PUT`, `PATCH`, `DELETE`, `OPTIONS` in `@fastify/cors` (fixing Fastify CORS's default `GET,HEAD,POST` restriction that blocked cross-origin `PUT /api/profile/inventory`, `PATCH /api/profile`, `PATCH /api/progress/:nodeId/notes`, and `DELETE /api/logs/:logId` on Vercel ↔ Render deployments).
  - Emitted `Cache-Control: no-store` on `/api/*` JSON responses, passed `cache: "no-store"` in browser `fetch`, added Workbox `navigateFallbackDenylist: [/^\/api\//]`, synced IndexedDB profile cache immediately on mutations, added visible `Unsaved changes` + `role="alert"` error banners on `InventoryPage`, and persisted lesson "No Hardware Today" toggles directly to MongoDB.

### Added
- **Release-Driven CD Pipeline (`.github/workflows/cd.yml` & `render.yaml`)**:
  - Added Render Docker blueprint (`render.yaml`) with `autoDeploy: false` and `/api/health` checks.
  - Added CI-gated `cd.yml` deploying `release/v*` branches to Render (`apps/api`) and Vercel (`apps/web`), verifying live health/URL checks, and then promoting `release/vX.Y.Z` → `main` via `--no-ff` + annotated tag `vX.Y.Z`.
- **Cross-Origin Auth Cookie Support (`COOKIE_SAME_SITE`)**:
  - Added `COOKIE_SAME_SITE` (`lax` | `strict` | `none`) env config in `apps/api/src/config/env.ts` and `authPlugin.ts` so Vercel ↔ Render HTTPS deployments persist `HttpOnly` JWT cookies cleanly across origins.
- **Resilient OpenRouter Timeout & Root `.env` Loading**:
  - Resolved monorepo root `.env` automatically when API commands run inside `apps/api`, raised Cloud AI timeout to `35s`, stripped optional markdown JSON fences, and surfaced `cloudModel` in `/api/ai/status` and Copilot UI.
- **Permanent Cloudflare R2 Media Storage (`R2MediaStorage`)**:
  - Added S3-compatible Cloudflare R2 backend (`MEDIA_STORAGE=r2` via `@aws-sdk/client-s3`) for persistent HIL bench proofs and Build Log attachments on Render while keeping `MEDIA_STORAGE=local` for dev/tests.

## [1.0.0] - 2026-11-26 (Milestone 7 — `release/v1.0.0` Full Spec Completion)

### Added
- **CMI & Pillar Historical Growth Timeline (`GET /api/profile/timeline`, `GrowthTimelineChart`)**:
  - Serves chronological CMI and 5-domain scores from `review_logs` + live snapshot telemetry.
  - Renders an interactive multi-overlay SVG timeline on `DashboardPage`.
- **Hardware Boss Badges Showcase (`HARDWARE_BADGE_CATALOG`, `HardwareBadgesShelf`)**:
  - Surfaces all 8 Phase Boss badges (`Zero Cold Joints` through `Compute Cluster Grandmaster`) with unlock status, earned timestamps, and deep-links to Boss labs.

## [0.6.0] - 2026-11-26 (Milestone 6 — `release/v0.6.0`)

### Added
- **Bench Settings & Portable JSON Backups (`SettingsPage`, `/api/profile/export`, `/api/profile/import`)**:
  - Dedicated `/settings` route allowing full configuration of `displayName`, `preferredFramework` (`esp-idf` / `platformio-arduino`), `hardwareAccessMode`, `hintAggressiveness`, `dailyGoalMinutes`, study window + timezone, and active Dream Project quests.
  - Added `BenchBackupSchema` (`schemaVersion: 1`) with validated JSON download/restore across profile, all 30 node states, and engineering logs cleanly deduplicated.
  - Added `"settings"` awareness to `BenchContext`, `AiCopilotDrawer`, and `DeterministicFallbackProvider`.
- **Route-Level Code-Splitting (`apps/web`)**:
  - Converted all 8 route pages in `App.tsx` to `React.lazy()` + `<Suspense>` chunks so Vite outputs modular bundles without `>500 kB` chunk warnings.
- **Playwright E2E Responsive Suite (`apps/web/e2e/bench.spec.ts`)**:
  - Automated end-to-end verification across `desktop-chromium` (`1440×900`) and `mobile-chromium` (`390×844`) testing auth, zero horizontal overflow, responsive sidebar/drawer/bottom bar, Skill Tree view switching, `⌘K` Context-Aware AI Copilot, Settings persistence, and JSON backup export against an isolated `mechatronics_e2e` MongoDB instance.
  - Wired `pnpm test:e2e` into `.github/workflows/ci.yml`.

## [0.5.0] - 2026-11-26 (Milestone 5 — `release/v0.5.0`)

### Added
- **Context-Aware AI Bench Copilot (`POST /api/ai/chat`, `BenchContext`, `AiCopilotDrawer`)**:
  - Accessible everywhere via top-bar **AI Copilot** button (`⌘K` / `Ctrl+K`) and contextual CTAs in Dashboard & Lesson Workspace.
  - Automatically tracks live app route, section, active curriculum node, active assessment/revision tab, Dream Project quest filter, and hardware mode (`hybrid` vs `virtual_only`).
  - Hydrates live MongoDB runtime telemetry (`CMI`, lagging pillar, overdue FSRS Debt Gate, missing BOM SKUs, node safety rules, and recent failed `mistakeTags`) across both `OpenAICompatibleAIProvider` (LM Studio / Cloud) and `DeterministicFallbackProvider`.
  - Renders dynamic location-specific starter prompts, one-click `4-Step Circuit Triage` handoff, and jump-to-route suggestions.
- **Navigation, Visual Craft & Responsive Overhaul (`apps/web`)**:
  - Replaced cluttered single-row wrapping header with a permanent desktop sidebar (`248px`), slim single-row top telemetry header with live route breadcrumb, native modal `<dialog>` mobile navigation drawer, and fixed mobile bottom tab bar (`env(safe-area-inset-bottom)`).
  - Added responsive `Phase List` view + Phase 0–7 jump bar alongside the desktop `DAG Canvas` in `SkillTreePage`, scrollable assessment tabs in `AssessmentHub`, `scrollbar-gutter: stable`, and `.bench-grid-bg` aesthetic.

## [0.4.0] - 2026-11-26 (Milestone 4 — `release/v0.4.0`)

### Added
- **Local AI Provider Abstraction (`apps/api/src/services/aiProvider.ts`)**:
  - `OpenAICompatibleAIProvider` for LM Studio (`http://localhost:1234/v1`) and optional Cloud OpenRouter fallback using `json_schema` structured outputs + strict Zod validation.
  - `DeterministicFallbackProvider` and `ResilientAIProvider` automatic failover chain powering `/api/ai/status`, `/api/ai/feynman/:nodeId`, `/api/ai/triage`, `/api/ai/mutate-problem`, and `/api/tests/:nodeId/feynman`.
- **Socratic Triage Assistant & Dynamic Mutation (`apps/web`)**:
  - `TriageAssistantModal` ("My circuit isn't working") 4-step Common Ground → Rail Voltage → Continuity → Serial Monitor coach.
  - "Mutate Scenario" button in `AssessmentHub` and live AI / Online-Offline status pills in `AppShell`.
- **Offline-First PWA & Idempotent Sync**:
  - Workbox service worker & web manifest via `vite-plugin-pwa`.
  - IndexedDB cache + outbound mutation queue (`apps/web/src/offline/`) synced idempotently via `POST /api/sync/batch` (`clientEventId` deduplication).

## [0.3.0] - 2026-11-26 (Milestone 3 — `release/v0.3.0`)

### Added
- **5-Tier Heavy Skill-Testing Engine (`@mechatronics/domain` & `@mechatronics/api`)**:
  - Parameterized Concept Drills + timed Hardcore Exam Mode with seeded numeric mutation.
  - Interactive SVG Schematic & Pinout Audits enforcing Instant-Fail "Magic Smoke" (`0%`).
  - Isolated Docker `g++` C++ Firmware Grader (`docker/cpp-grader/Dockerfile` + `esp_mock.hpp`) running `--network=none --read-only` unit tests.
  - Wokwi (`diagram.json` + serial regex) and simulator deliverable verification (`wokwiVerifier.ts`).
  - Multipart Bench Proof (HIL) uploads gated by the 3-point Pre-Flight Safety Gate (`mediaStorage.ts`).
  - Deterministic Feynman rubric evaluator (`gradeFeynmanDeterministic`), node progression (`available -> in_progress -> virtual_passed -> mastered`), downstream DAG unlocking, Zero-Spam 24h / 3-remedial-drill Retake Lock, failure rollback, streaks/freezes, and Boss badges.
- **Revision Hub (`/reviews`) & Personal Engineering Log (`/log`)**:
  - FSRS Recall Deck (`1=Again..4=Easy`) writing immutable `review_logs`, 5-Minute Weakness Warmups, and 10-Minute Mixed-Signal Sprints.
  - Timestamped Build Journal with measurements, tags, and media attachments.
- **Curriculum Resource Fix**: Corrected `node_p0_multimeter` video link from Soldering tutorial to Multimeter tutorial.

## [0.2.0] - 2026-11-26 (Milestone 2 — `release/v0.2.0`)

### Added
- **Frontend Web Bench (`@mechatronics/web`)**:
  - Vite + React 19 + Tailwind CSS v4 SPA with dark-bench oscilloscope theme and accessible native `<dialog>` modals.
  - `LoginPage`: single-user bench unlock with deferred `:user-invalid` & `aria-invalid` validation.
  - `DashboardPage`: live 1–100% CMI ring gauge, Class I–VI progression ladder, Probation alert banner, 5-axis SVG `CompetencyRadar`, 3 Core Pillars + 2 Foundations bars with 30-day deltas, Imbalance Alert, 7-Day Focused Sprint modal launcher, and active bench queue.
  - `SkillTreePage`: 8-phase interactive DAG with SVG bezier prerequisite edges, zoom controls, Dream Project Quest Line filter pills, FSRS decay "rust" indicators, and `Bench Ready` / `Virtual Sandbox` badges.
  - `LessonWorkspacePage`: one-click **"No Hardware Today"** toggle swapping physical bench steps for embedded Wokwi/Falstad sandboxes, mandatory 3-point **Pre-Flight Safety Gate** on high-current nodes, curated resources, Just-in-Time C++ topics, Feynman rubric, and persistent bench notes.
  - `InventoryPage`: desk BOM inventory editor with catalog quick-add and live lab readiness preview.
  - Web component & integration test suite (`apps/web/test/web.test.tsx`).
- **CI/CD, Deployment & Documentation**:
  - GitHub Actions CI (`.github/workflows/ci.yml`) and Release automation (`.github/workflows/release.yml`) backed by `mongo:7` service containers.
  - `.github/PULL_REQUEST_TEMPLATE.md`, `apps/web/vercel.json`, `apps/api/Dockerfile`, `docker-compose.prod.yml`.
  - Complete documentation suite under `docs/` (`ARCHITECTURE.md`, `CURRICULUM.md`, `API.md`, `CONTRIBUTING.md`, `DEPLOYMENT.md`).

## [0.1.0] - 2026-11-26 (Milestone 1 — `release/v0.1.0`)

### Added
- `pnpm` monorepo with `packages/domain`, `apps/api`, and `docker-compose.yml` (`mongo:7`).
- `@mechatronics/domain`: Zod schemas, 30-node Phases 0–7 curriculum seed (`curriculumWeight` = 100), `ts-fsrs` v6 scheduler & 60/40 Revision Debt Gate, CMI / Class I–VI / 7-day Probation / 5-Pillar scoring engine, Focused Sprint Decay Shield, Magic Smoke & Retake Lock penalties, and BOM matcher.
- `@mechatronics/api`: Fastify 5 API with `scrypt` + `HttpOnly` JWT cookie auth, MongoDB index bootstrapper, idempotent `pnpm db:seed`, and core profile/inventory/sprint/curriculum/preflight endpoints.
- Unit and integration test suites across `packages/domain` (18 tests) and `apps/api` (6 tests).
