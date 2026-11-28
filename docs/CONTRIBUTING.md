# Contributing, Branching & Release Workflow

This repository follows a clean **Git Flow (`feat/*` / `fix/*` → `develop` → `release/vX.Y.Z` → `main`)** so `main` stays clean, tagged, and backed by verified Render + Vercel deployments.

---

## 1. Branching Model

| Branch Pattern | Purpose | Flows Into |
| :--- | :--- | :--- |
| `main` | Clean, production-verified, tagged snapshots only | Protected (promoted automatically by `cd.yml`) |
| `develop` | Integration branch for passing features and bug fixes | PR into `release/vX.Y.Z` |
| `feat/<slug>` / `fix/<slug>` | Feature milestones and bug fixes | PR into `develop` |
| `release/vX.Y.Z` | Release candidate branch that triggers production deploy | Automatically merged into `main` & tagged `vX.Y.Z` |

---

## 2. Automated CI → Release Deploy → Promote Flow

1. **Develop Features & Fixes**:
   - Branch from `develop`: `git checkout -b feat/my-feature develop`.
   - Open a PR into `develop`. **CI** ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) runs `pnpm build`, `pnpm typecheck`, `pnpm test`, Playwright E2E, and idempotent DB seeding on PRs and pushes to `develop`.
2. **Cut or Open a Release PR**:
   - When `develop` is green and ready to ship, open a PR from `develop` into `release/vX.Y.Z` (e.g., `release/v1.1.0`).
   - Once CI passes on the PR and it is merged into `release/vX.Y.Z`:
     - **CI** completes on `release/vX.Y.Z`.
     - **CD** ([`.github/workflows/cd.yml`](../.github/workflows/cd.yml)) automatically runs:
       1. Deploys `apps/api` on Render and verifies `/api/health`.
       2. Deploys `apps/web` on Vercel and verifies `WEB_URL`.
       3. Only after both live checks succeed does `cd.yml` merge (`--no-ff`) `release/vX.Y.Z` into `main`, push tag `vX.Y.Z`, and sync Render's tracked branch back to `main`.
3. **GitHub Release Notes**:
   - Pushing tag `vX.Y.Z` triggers [`.github/workflows/release.yml`](../.github/workflows/release.yml) to publish the GitHub Release.

*(You can also trigger `cd.yml` manually from GitHub Actions → **Run workflow** for any `release/v*` branch or `main`.)*

---

## 3. Local Pre-PR Checklist

```bash
docker compose up -d
pnpm build
pnpm typecheck
pnpm test
pnpm test:e2e
```

Never commit `.env` or `uploads/` (both are listed in `.gitignore`).
