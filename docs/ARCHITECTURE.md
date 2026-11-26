# System Architecture & Scoring Formulas

## 1. Monorepo Architecture

```text
apps/web (React 19 + Vite + Tailwind v4)
   │  REST over HTTPS + HttpOnly JWT Cookie
   ▼
apps/api (Fastify 5 + MongoDB Driver 7)
   │  Imports pure TypeScript engines & Zod schemas
   ▼
packages/domain (@mechatronics/domain)
   ├── schemas/     (Zod runtime contracts)
   ├── curriculum/  (8 phases, 30 nodes, 22 catalog parts)
   └── engines/     (fsrs.ts, mastery.ts, sprint.ts, penalties.ts, bom.ts)
```

Sharing `@mechatronics/domain` guarantees identical formula behavior and Zod validation across backend persistence, frontend previews, and CI tests.

---

## 2. MongoDB Collections & Indexes

| Collection | Primary Key | Purpose | Key Indexes |
| :--- | :--- | :--- | :--- |
| `profile` | `"solo_profile"` | Settings, inventory, sprint state, gamification, materialized `masterySnapshot` | `_id` |
| `curriculum_nodes` | `"node_pX_slug"` | 30 DAG nodes across Phases 0–7 | `_id` |
| `user_progress` | `nodeId` | Node status, `S_i` components, `preFlightCompleted`, `retakeLock`, `fsrsCard`, `notes` | `fsrsCard.nextReviewAt`, `status` |
| `test_attempts` | `ObjectId` | Immutable ledger of graded quizzes, audits, C++ fixes, labs, HIL proofs | `{ mistakeTags, nodeId }`, `{ nodeId, createdAt }`, `clientEventId` (unique sparse) |
| `review_logs` | `ObjectId` | Immutable FSRS review history + historical CMI/domain snapshots | `{ reviewedAt, nodeId }`, `clientEventId` (unique sparse) |
| `engineering_logs` | `ObjectId` | Timestamped build journal entries & attachments | `{ nodeId, createdAt }` |

---

## 3. Core Mathematical & State Engines

### Node Mastery Score (`S_i`)
For each node $i$:
$$S_i = 0.35 \cdot \text{Exam\_and\_Debug\_Score} + 0.35 \cdot \text{Lab\_and\_HIL\_Proof} + 0.30 \cdot \text{Live\_FSRS\_Retention}$$

- **Lab & HIL Credit Policy**:
  - `requiresPhysicalHardware: true`: `70` on Virtual Lab completion, `100` on Bench Proof (HIL) verification.
  - `requiresPhysicalHardware: false`: `100` on Virtual/CAD/KiCad completion.

### Continuous Curriculum Mastery Index (`CMI`)
$$\text{CMI} = \text{clamp}_{[1, 100]}\left(\sum_{i=1}^{30} \frac{w_i}{100} \cdot S_i\right)$$
where $\sum w_i = 100.0$. Because `Live_FSRS_Retention` decays over time via `ts-fsrs` v6, neglecting reviews pulls CMI downward.

### Class I–VI Tiers & 7-Day Probation
| CMI Range | Class |
| :--- | :--- |
| `1% – 15.99%` | Class I: Bench Apprentice |
| `16% – 35.99%` | Class II: Circuit Technician |
| `36% – 55.99%` | Class III: Embedded Engineer |
| `56% – 75.99%` | Class IV: Mechatronics Builder |
| `76% – 90.99%` | Class V: Systems Integrator |
| `91% – 100%` | Class VI: Systems Grandmaster |

If CMI falls below the active Class threshold, the learner enters a **7-day Probation Window** rather than instant demotion. Recovering above the floor clears probation; failing to recover within 7 days demotes one Class.

### 5-Domain Competency Radar (`P_d`)
3 Core Pillars (`programming`, `electrical`, `mechanical`) and 2 Foundational Multipliers (`math`, `physics`):
$$P_d = \frac{\sum_{i} \left(w_i \cdot \text{domainWeights}_i[d] \cdot S_i\right)}{\sum_{i} \left(w_i \cdot \text{domainWeights}_i[d]\right)}$$

- **Imbalance Alert**: Triggered when $\max(\text{corePillars}) - \min(\text{corePillars}) > 20$ points.
- **7-Day Focused Sprint & Decay Shield**: Filters active nodes to those heavy in the target pillar (`domainWeights[d] >= 0.20`) and shields non-sprint overdue reviews unless retrievability drops critically (`R < 0.70`).

### 60/40 Revision Debt Gate
New forward lessons lock automatically whenever:
- `overdueReviewsCount >= 15`, **OR**
- Any completed phase's average live FSRS retrievability drops below `0.75`.

### High-Stakes Penalties
- **Instant-Fail Magic Smoke**: Violating a node's `safetyCriticalRules` forces `score = 0`.
- **Zero-Spam Retake Lock**: 24-hour cooldown, OR early unlock after completing 3 targeted remedial drills on missed `mistakeTags`.
- **Failure Rollback**: Deducts `15` points from `examDebugScore` and strips `17.5%` (within 15–20%) of node `earnedXp`.
