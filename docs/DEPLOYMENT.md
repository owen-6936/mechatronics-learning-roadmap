# Deployment Guide

## Recommended Architecture: Hybrid Vercel + Local/Tunneled API + MongoDB Atlas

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
