# Contributing, Branching & Release Workflow

This repository follows a **feature-branch → Pull Request → `main` → `release/vX.Y.Z`** workflow so every roadmap milestone is independently reviewed, CI-verified, and cleanly versioned.

---

## 1. Branching Model

| Branch Pattern | Purpose | Target |
| :--- | :--- | :--- |
| `main` | Always green, deployable integration branch | Protected (merge via PR) |
| `feat/milestone-N-<slug>` | Milestone or feature implementation branches | PR into `main` |
| `fix/<slug>` | Bug fixes or hotfixes | PR into `main` (and cherry-pick to active `release/*` if needed) |
| `release/vX.Y.Z` | Stabilized release snapshots (e.g., `release/v0.1.0`, `release/v0.2.0`) | Tagged `vX.Y.Z` |

### Milestone Branches
All 7 spec milestones (`feat/milestone-1-*` through `feat/milestone-7-*`) are merged into `main` via `--no-ff` merges with stabilized `release/v0.1.0` through `release/v1.0.0` snapshots.

---

## 2. Connecting to GitHub & Release-Driven Promotion

Once you create an empty repository on GitHub and configure Render + Vercel secrets (see [`DEPLOYMENT.md`](DEPLOYMENT.md)):

```bash
git remote add origin https://github.com/<your-username>/mechatronics-learning-roadmap.git
git push -u origin main
git push -u origin release/v1.0.0
```

### Release-First Deploy & Promote Flow
1. Cut or push a release branch `release/vX.Y.Z` (for example `release/v1.0.0` or future `release/v1.1.0`).
2. **CI** ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) runs automatically on `release/v*` (`pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, and `pnpm db:seed`).
3. Once CI succeeds, **CD** ([`.github/workflows/cd.yml`](../.github/workflows/cd.yml)) deploys the release branch:
   - Deploys `apps/api` to Render and verifies `/api/health`.
   - Deploys `apps/web` to Vercel and verifies `WEB_URL`.
   - Only after both deployments succeed does `cd.yml` merge `release/vX.Y.Z` into `main` (`--no-ff`) and push tag `vX.Y.Z`.
4. Pushing tag `vX.Y.Z` triggers [`.github/workflows/release.yml`](../.github/workflows/release.yml) to publish the GitHub Release notes.

*(You can also trigger `cd.yml` manually from GitHub Actions → **Run workflow** for any `release/v*` branch.)*

---

## 3. Local Pre-PR Checklist

```bash
docker compose up -d
pnpm build
pnpm typecheck
pnpm test
pnpm db:seed
```
Never commit `.env` or `uploads/` (both are listed in `.gitignore`).
