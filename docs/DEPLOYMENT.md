# Deployment Guide

## Recommended Production Flow: Release-Driven CD (Vercel + Render + MongoDB Atlas)

Deployments are triggered from **`release/v*` branches** via [`.github/workflows/cd.yml`](../.github/workflows/cd.yml), and **`main` is updated automatically only after both backend & frontend deployments succeed**:

```text
push release/vX.Y.Z
   └──▶ CI (.github/workflows/ci.yml: Docker g++, build, typecheck, unit tests, Playwright E2E)
          └──▶ CD (.github/workflows/cd.yml)
                 ├── 1. Deploy apps/api (Dockerfile) to Render + poll /api/health
                 ├── 2. Deploy apps/web (Vercel CLI prebuilt / hook) + smoke check WEB_URL
                 └── 3. Merge release/vX.Y.Z ──no-ff──▶ main & push tag vX.Y.Z
                                                          └──▶ release.yml publishes GitHub Release
```

### Step 1: Database — MongoDB Atlas M0 (Free)
1. Create a free M0 cluster on MongoDB Atlas and database user.
2. In **Network Access**, allow access from Render (`0.0.0.0/0` unless using static egress IPs).
3. Copy your `mongodb+srv://...` connection string (`MONGODB_URI`). Render's first API boot will automatically run `seedDatabase(db)` cleanly.

### Step 2: Backend — Render (`render.yaml` / `apps/api/Dockerfile`)
1. Connect your GitHub repo on Render as a **Blueprint** using [`render.yaml`](../render.yaml) (or Web Service using Docker with path `./apps/api/Dockerfile` and Docker Context `.`).
2. Keep **Auto-Deploy = No** (`autoDeploy: false` in `render.yaml`) so broken pushes never go live.
3. Configure these Render environment variables:

| Variable | Value |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `PORT` | `4000` |
| `HOST` | `0.0.0.0` |
| `CORS_ORIGIN` | `https://<your-vercel-app>.vercel.app` |
| `COOKIE_SAME_SITE` | `none` *(required for cross-origin Vercel ↔ Render cookies over HTTPS)* |
| `MONGODB_URI` | `mongodb+srv://...` |
| `MONGODB_DB_NAME` | `mechatronics` |
| `JWT_SECRET` | `>= 32` char random string |
| `APP_PASSWORD_HASH` | Output of `pnpm hash-password "your-passphrase"` |
| `AI_PROVIDER` | `cloud` *(or `deterministic`)* |
| `CLOUD_AI_BASE_URL` | `https://openrouter.ai/api/v1` |
| `CLOUD_AI_API_KEY` | Your OpenRouter API key |
| `CLOUD_AI_MODEL` | `nvidia/nemotron-3.5-super-vl:free` *(or any OpenRouter model)* |
| `MEDIA_STORAGE` | `r2` *(persists HIL photos/videos/traces across Render redeploys)* |
| `R2_ENDPOINT` | `https://<CLOUDFLARE_ACCOUNT_ID>.r2.cloudflarestorage.com` |
| `R2_BUCKET` | Your Cloudflare R2 bucket name (e.g., `mechatronics-media`) |
| `R2_ACCESS_KEY_ID` | Cloudflare R2 S3 API Access Key ID |
| `R2_SECRET_ACCESS_KEY` | Cloudflare R2 S3 API Secret Access Key |
| `R2_KEY_PREFIX` | `uploads` |

#### Setting up Cloudflare R2 (10 GB/month Free)
1. In the **Cloudflare Dashboard → R2 Object Storage**, create a private bucket (e.g., `mechatronics-media`). *(Public bucket access is not needed because `apps/api` streams files behind your JWT cookie at `/api/media/:filename`.)*
2. Click **Manage R2 API Tokens → Create API Token** with **Object Read & Write** permissions scoped to that bucket.
3. Copy the **S3 API Endpoint** (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`), **Access Key ID**, and **Secret Access Key** into Render's environment variables above.

### Step 3: Frontend — Vercel (`apps/web/vercel.json`)
1. Import your repo in Vercel and set **Root Directory** to `apps/web`.
2. In Vercel Project Settings → **Git**, turn **off** automatic production branch deploys if you want `.github/workflows/cd.yml` to own every production deploy strictly from verified `release/v*` branches.
3. Add Vercel Environment Variable:
   - `VITE_API_BASE_URL`: `https://<your-render-service>.onrender.com`

### Step 4: GitHub Repository Secrets & Variables (for `.github/workflows/cd.yml`)

**Repository Secrets:**
| Secret | How to get it |
| :--- | :--- |
| `RENDER_API_KEY` + `RENDER_SERVICE_ID` | **Preferred:** Render Account Settings → API Keys, and your service URL `srv-...`. Lets `cd.yml` switch Render to `release/v*`, deploy, and wait for `live`. |
| `RENDER_DEPLOY_HOOK_URL` | Optional alternative fallback if not using Render API keys. |
| `VERCEL_TOKEN` + `VERCEL_ORG_ID` + `VERCEL_PROJECT_ID` | **Preferred:** Vercel Account Tokens + Project Settings (`prj_...` / `team_...`). Builds & deploys the exact `release/v*` commit. |
| `VERCEL_DEPLOY_HOOK_URL` | Optional alternative fallback if not using Vercel CLI tokens. |

**Repository Variables (optional but recommended for automated smoke verification before merging to `main`):**
- `API_HEALTH_URL`: `https://<your-render-service>.onrender.com/api/health`
- `WEB_URL`: `https://<your-vercel-app>.vercel.app`

---

## Hybrid Alternative: Vercel + Local/Tunneled API + MongoDB Atlas

Because this platform integrates with your **RTX 2050 LM Studio server (`localhost:1234`)** and an **isolated Docker `g++` C++ firmware grader** (Milestone 3), the best balance of cost (\$0/month), multi-device access, and local hardware power is:

1. **Database — MongoDB Atlas M0 (Free 512MB Tier)**:
   - Shared single source of truth synced across laptop, desktop, and phone.
2. **Frontend (`apps/web`) — Vercel**:
   - Automatic PR preview URLs, HTTPS (required for PWA/offline storage), and instant global CDN.
   - Configured via `apps/web/vercel.json`.
   - Set **Root Directory** to `apps/web` in Vercel (or build from monorepo root using the commands in `apps/web/vercel.json`) and set `VITE_API_BASE_URL` to your API URL (e.g., `https://bench-api.your-tailnet.ts.net` or `https://api.yourdomain.com`).
3. **Backend (`apps/api`) — Local Docker (`docker-compose.prod.yml`) + Cloudflare Tunnel / Tailscale Funnel**:
   - Runs locally on your RTX 2050 laptop or home server so it has zero-latency access to LM Studio (`host.docker.internal:1234/v1`) and Docker `g++` sandboxes, while remaining securely reachable from your phone over HTTPS.

---

## Option A: Deploying `apps/web` to Vercel

1. Import the GitHub repository in Vercel.
2. Configure **Root Directory**: `apps/web`.
3. Add environment variable:
   - `VITE_API_BASE_URL`: `https://your-api-domain`
4. Every PR into `main` gets a Vercel preview; merging to `main` deploys production.

---

## Option B: Running `apps/api` in Production Docker (Local/Home Server)

1. Generate a production password hash and strong JWT secret:
   ```bash
   pnpm hash-password "your-strong-passphrase"
   ```
2. Update `.env`:
   ```env
   NODE_ENV=production
   PORT=4000
   CORS_ORIGIN=https://your-vercel-app.vercel.app
   MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/mechatronics
   MONGODB_DB_NAME=mechatronics
   JWT_SECRET=<at-least-32-random-characters>
   APP_PASSWORD_HASH=scrypt$...
   ```
3. Build and launch:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```
4. Expose `http://localhost:4000` over HTTPS using **Cloudflare Tunnel** (`cloudflared tunnel --url http://localhost:4000`) or **Tailscale Funnel** (`tailscale funnel 4000`).

---

## Option C: 24/7 Cloud Hosting for `apps/api` (Fly.io / Render / Railway)

If you want `apps/api` online even when your laptop is asleep:
- Deploy `apps/api/Dockerfile` to Fly.io, Render, or Railway with the same `.env` variables above.
- Set `AI_PROVIDER=cloud` (OpenRouter API key) or `AI_PROVIDER=deterministic` since `localhost:1234` won't be reachable from a cloud container.
- Note: Docker-in-Docker C++ grading (Milestone 3) requires a VM host with Docker socket access (e.g., a small VPS or Fly Machine), whereas PaaS containers without Docker gracefully fall back to `sandbox_unavailable` / Wokwi verification.

---

## Option D: Local AI Setup (RTX 2050 4GB VRAM + LM Studio)

1. Load a 3B–4B `Q4_K_M` GGUF model (such as **NVIDIA Nemotron 3 Nano 4B**) in LM Studio (~2.2–2.8GB VRAM).
2. Start the OpenAI-compatible local server:
   ```bash
   lms server start --port 1234
   ```
3. Confirm `.env` has:
   ```env
   AI_PROVIDER=local
   LM_STUDIO_URL=http://localhost:1234/v1
   LM_STUDIO_MODEL=nvidia/nemotron-3-nano-4b
   ```
4. If LM Studio is stopped or away from your laptop, `ResilientAIProvider` automatically fails over to `CloudOpenAICompatProvider` (if configured) or `DeterministicFallbackProvider` with zero downtime.
