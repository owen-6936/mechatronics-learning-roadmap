# ESP32-S3 Mechatronics Mastery Platform

<img src="apps/web/public/pwa-maskable-512x512.png" alt="ESP32-S3 Mechatronics Mastery" width="128" height="128" style="display:block;margin:auto; margin-bottom:1rem;">

A single-user, multi-device-synced gamified learning platform designed to eliminate tutorial hell, hardware paralysis, and silent circuit failures across an 8-phase (~180–220 hour) ESP32-S3 mechatronics curriculum.

Spec source: [ESP32-S3 Mechatronics Learning Roadmap - Google Gemini.pdf](ESP32-S3%20Mechatronics%20Learning%20Roadmap%20-%20Google%20Gemini.pdf)

---

## Dream Projects Anchored in the Curriculum

| Project | Target Build | Primary Unlocks |
| :--- | :--- | :--- |
| **Project A** | 100W / 65W / 45W Fast-Charging USB-C PD Power Station (`v1 DC -> v2 AC`) | Phases 1, 2, 3, 6 |
| **Project B** | "Tony Stark" Edge-to-Cloud AI Agent (ESP32-S3 I2S audio/actuator + Linux LLM) | Phases 2, 4 |
| **Project C** | Custom ESP32-S3 Quadcopter Drone (1-Axis PID Rig -> Dual-Loop Flight Controller) | Phases 1–6 |
| **Project D** | Distributed Compute-Pooling Cluster (Embedded Linux, WireGuard/eBPF, Ray/Slurm) | Phase 7 |

---

## Architecture & Workspace Layout

```text
mechatronics-learning-roadmap/
├── packages/domain/       # Pure TS Zod schemas, 34-node curriculum seed, FSRS v6, CMI, Pillars, Penalties, BOM
├── apps/api/              # Fastify 5 API, MongoDB driver/indexes, scrypt + HttpOnly JWT cookie auth
├── apps/web/              # Vite + React 19 + Tailwind CSS v4 web bench (Dashboard, Skill Tree DAG, Labs, BOM)
├── .github/workflows/     # GitHub Actions CI & release automation
├── docs/                  # Architecture, Curriculum Matrix, API, Contributing/Git Flow, Deployment
├── docker-compose.yml     # Local MongoDB 7 container for dev/tests
└── docker-compose.prod.yml# Production API container setup
```

---

## Quickstart (Local Development)

### Prerequisites

- Node.js `>= 22` (tested on `v26.7.0`)
- `pnpm` (`12.18.0`)
- Docker (for local MongoDB 7 fallback, or a MongoDB Atlas M0 URI)

### 1. Configure Environment

```bash
cp .env.example .env
pnpm hash-password "your-bench-passcode"
# Paste the generated APP_PASSWORD_HASH into .env (and set a 32+ char JWT_SECRET)
```

### 2. Start MongoDB & Install Dependencies

```bash
pnpm install
docker compose up -d
pnpm db:seed
```

### 3. Run API + Web Bench

```bash
pnpm dev
```

- Web UI: `http://localhost:5173` (proxies `/api/*` to `http://localhost:4000`)
- API Health: `http://localhost:4000/api/health`

### 4. Verification Commands

```bash
pnpm build       # Compile @mechatronics/domain, @mechatronics/api, and Vite bundle
pnpm typecheck   # Strict TypeScript checks across all 3 workspaces
pnpm test        # Domain unit tests + MongoDB API integration tests + Web UI tests
pnpm test:e2e    # Playwright desktop (1440px) & mobile (360px) E2E responsive & persistence verification
```

Built-in Settings now also includes a **Curriculum & Resource Management Studio** to edit study modules, videos/readings, pre-flight checks, rubrics, phases, and the BOM parts catalog directly in MongoDB.

---

## Milestone Roadmap Status

| Milestone | Scope | Status | Branch / Release |
| :--- | :--- | :--- | :--- |
| **M1** | Monorepo, `@mechatronics/domain` (30 nodes, FSRS v6, CMI/Pillars, Penalties, BOM), Fastify API, MongoDB Seed | Complete | `feat/milestone-1-foundation` → `main` (`release/v0.1.0`) |
| **M2** | `apps/web` (Login, Dashboard + 5-Axis Radar, Skill Tree DAG, Lesson Workspace + Pre-Flight Gate, Inventory), Docs, CI/CD, Deployment configs | Complete | `feat/milestone-2-web-ui-docs-ci` → `main` (`release/v0.2.0`) |
| **M3** | Isolated Docker `g++` C++ firmware grader, 5-Tier Testing Engine, FSRS Revision Hub, Engineering Log media uploads | Complete | `feat/milestone-3-testing-revision` → `main` (`release/v0.3.0`) |
| **M4** | LM Studio local AI (`Nemotron 3 Nano 4B`), Feynman Mode, Socratic Triage, Offline-First PWA IndexedDB sync | Complete | `feat/milestone-4-ai-offline-pwa` → `main` (`release/v0.4.0`) |
| **M5** | Navigation & Responsive UI Overhaul (Sidebar, Slim Telemetry Header, Mobile `<dialog>` Drawer + Bottom Bar, Skill Tree Phase List) + Context-Aware AI Copilot (`⌘K` / `/api/ai/chat`) | Complete | `feat/milestone-5-polish-ai-copilot-responsive` → `main` (`release/v0.5.0`) |
| **M6** | Bench Settings & JSON Backup Export/Import (`SettingsPage`), Route Code-Splitting (`React.lazy`), Playwright E2E Responsive Suite (`desktop` + `mobile`) | Complete | `feat/milestone-6-settings-codesplit-e2e` → `main` (`release/v0.6.0`) |
| **M7** | CMI & Pillar Growth Timeline (`GET /api/profile/timeline`), 8 Hardware Badges Showcase, Full Spec Completion | Complete | `feat/milestone-7-timeline-badges-v1` → `main` (`release/v1.0.0`) |
| **M8** | Mobile Responsiveness Overhaul, Cross-Origin Auth/Persistence Fix, MongoDB Curriculum & Resource CMS, Standalone PWA | Complete | `develop` (`b400830`) |
| **M9** | 34-Node Curriculum Upgrade, Per-Node Custom Drills/Schematics/10 C++ Labs, Cloud `g++` Fallback, Git Flow & Release CD Fix | In Progress | `feat/milestone-9-curriculum-assessments-upgrade` → `develop` → `release/*` → `main` |

---

## Documentation Index

- [Architecture & Formulas](docs/ARCHITECTURE.md)
- [Full 8-Phase Curriculum Matrix](docs/CURRICULUM.md)
- [REST API Reference](docs/API.md)
- [Git Branching, PRs & Releases](docs/CONTRIBUTING.md)
- [Deployment Guide (Vercel + Local/Cloud API + Atlas)](docs/DEPLOYMENT.md)
- [Changelog](CHANGELOG.md)
