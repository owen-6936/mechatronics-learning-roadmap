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
1. `feat/milestone-1-foundation` → Merged into `main` (`release/v0.1.0`)
2. `feat/milestone-2-web-ui-docs-ci` → Open PR into `main` → Cut `release/v0.2.0`
3. `feat/milestone-3-testing-revision` → Future Milestone 3 PR
4. `feat/milestone-4-ai-offline-pwa` → Future Milestone 4 PR

---

## 2. Connecting to GitHub & Merging a Milestone via PR

Once you create an empty repository on GitHub:

```bash
git remote add origin https://github.com/<your-username>/mechatronics-learning-roadmap.git
git push -u origin main
git push -u origin release/v0.1.0
git push -u origin feat/milestone-2-web-ui-docs-ci
```

Then open a Pull Request from `feat/milestone-2-web-ui-docs-ci` → `main` using `.github/PULL_REQUEST_TEMPLATE.md`. GitHub Actions (`.github/workflows/ci.yml`) will spin up `mongo:7` and run `pnpm build`, `pnpm typecheck`, `pnpm test`, and `pnpm db:seed`.

### Cutting a Release After PR Merge
```bash
git checkout main
git pull origin main
git checkout -b release/v0.2.0
git tag -a v0.2.0 -m "Release v0.2.0: Milestone 2 Web Bench, Docs, CI & Deploy Configs"
git push -u origin release/v0.2.0 --tags
```
Pushing the `v*.*.*` tag triggers `.github/workflows/release.yml` to verify all tests and publish a GitHub Release with generated release notes.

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
