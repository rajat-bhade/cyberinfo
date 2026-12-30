# CyberInfo — Security Operations Platform

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-29d4ff?style=flat-square&logo=react&logoColor=041114)
![TanStack Start](https://img.shields.io/badge/TanStack%20Start-SSR-2df598?style=flat-square)
![Supabase](https://img.shields.io/badge/Supabase-pgvector-3ECF8E?style=flat-square&logo=supabase&logoColor=041114)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ed?style=flat-square&logo=docker&logoColor=white)

A full-stack security operations dashboard for threat correlation, incident management, CVE/Rapid7 intelligence, and AI-assisted remediation recommendations.

## What it does

- **Threat Correlation & Intelligence** — correlate incidents against historical incidents (semantic embeddings via pgvector), CVEs, and Rapid7 research feeds, mapped to MITRE ATT&CK techniques.
- **Incident Management** — create, triage, verify, assign, update status, delete, and track incidents across the enterprise.
- **AI/NLP Analysis Pipeline** — extract IOCs/entities, relations, MITRE ATT&CK techniques, risk scores, and mitigations from manual reports, uploaded PDFs, or URLs.
- **CVE Database & Rapid7 Blogs** — search and sync public vulnerability and research feeds.
- **Public Blocklist API** — `GET /api/blocklist.json` (supports `?format=plain`, `?type=ip|domain|hash|url`, and optional `?token=...` auth).
- **Notifications, Reports & User Management** — unread alerts, CSV/JSON/printable report exports, and Supabase-backed user management.

## Tech stack

- **TanStack Start** — full-stack React 19 framework with SSR and server functions.
- **TanStack Query & Router** — data fetching, caching, and file-based routing.
- **Nitro (`node-server` preset)** — Node.js production server (required for `onnxruntime-node`, `pdf-parse`, and `jsdom`).
- **Supabase** — PostgreSQL (with `pgvector`), Auth, and SQL migrations under `supabase/migrations/`.
- **Tailwind CSS v4** & **Lucide React** — styling and iconography.
- **Zod** — runtime validation for server functions.

## Environment variables

Copy `.env.example` to `.env` (never commit `.env`):

```sh
cp .env.example .env
```

Required variables:

- `SUPABASE_URL` — your Supabase project URL (no quotes or trailing slash)
- `SUPABASE_PUBLISHABLE_KEY` — Supabase anon/publishable key
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role/secret key (server-side only)
- `SESSION_SECRET` — random string of 32+ characters

Optional variables:

- `PUBLIC_APP_URL` — deployed base URL (used for email-confirmation redirects and HTTPS cookie flags; defaults to `http://localhost:8080`)
- `NVD_API_KEY` — speeds up CVE history backfill
- `PAGERDUTY_ROUTING_KEY` — enables PagerDuty Events API v2 escalation
- `BLOCKLIST_API_TOKEN` — protects `GET /api/blocklist.json`

## Local development

```sh
npm install
npm run dev
```

The dev server runs at `http://localhost:8080`.

## Production build & start

```sh
npm run typecheck
npm run build
npm start
```

`npm run build` outputs a standalone Node.js server bundle under `.output/`.

## Deployment

### Docker (Render, Railway, Fly.io, Cloud Run, VPS)

A production `Dockerfile` is included:

```sh
docker build -t cyberinfo .
docker run -p 3000:3000 --env-file .env cyberinfo
```

> Avoid edge/Cloudflare Worker presets for this app — `@huggingface/transformers` (`onnxruntime-node`), `pdf-parse`, and `jsdom` require a persistent Node.js runtime.

### Database setup

Apply the SQL migrations in `supabase/migrations/` to your Supabase project before starting the app.
