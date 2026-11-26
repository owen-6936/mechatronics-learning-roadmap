## Summary

<!-- Describe the milestone or feature implemented on this branch and link relevant docs/issues. -->

- **Branch / Milestone**: `feat/milestone-X-...`
- **Target**: `main` (or `release/vX.Y.Z`)

## Changes Made

- [ ] Domain engine / curriculum updates (`packages/domain`)
- [ ] Backend API / MongoDB updates (`apps/api`)
- [ ] Frontend PWA / UI updates (`apps/web`)
- [ ] Documentation & Changelog updated (`README.md`, `docs/`, `CHANGELOG.md`)

## Verification Checklist

- [ ] `pnpm build` passes with zero errors
- [ ] `pnpm typecheck` passes across all workspaces
- [ ] `pnpm test` passes (domain unit tests, API integration tests, web component tests)
- [ ] `pnpm db:seed` succeeds idempotently (if curriculum/schema changed)
- [ ] Curriculum invariants verified (`sum(curriculumWeight) === 100`, acyclic DAG)
- [ ] No `.env` or secrets staged in diff
