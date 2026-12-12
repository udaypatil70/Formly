# Formly

**Build beautiful forms in minutes. Collect answers. Analyze responses. Repeat.**

Formly is a production-ready, full-featured form builder platform. It pairs a drag-and-drop form builder with a server-side form rendering engine, payments, subscription billing, real-time analytics, embeddable forms, templates, and an admin panel — packaged as a pnpm + Turborepo monorepo.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Configuration Reference](#configuration-reference)
- [Available Scripts](#available-scripts)
- [Webhooks](#webhooks)
- [Deployment](#deployment)
  - [Option A: Render + Vercel (recommended)](#option-a-render--vercel-recommended)
  - [Option B: All on Render](#option-b-all-on-render)
- [Project Structure](#project-structure)
- [License](#license)

---

## Overview

Formly lets anyone build, publish, and manage forms with advanced features typically reserved for paid SaaS products:

- A visual **form builder** with 15+ field types and conditional logic
- **Payment collection** through Razorpay, including recurring **Pro subscriptions**
- **Real-time response analytics** and an exportable ledger
- **Embedding** via link, QR code, iframe, or a standalone `<script>` embed
- **Webhook delivery** and **email notifications**
- **Custom domains**, dark mode, templates, and a role-gated admin panel

Everything runs through the same codebase — no external form services required.

## Features

| Area | Details |
|---|---|
| **Form builder** | Drag-and-drop layout (dnd-kit), 15+ field types, page modes (single-page / one-question-at-a-time / page breaks), start & end screens, section jumps, conditional logic groups |
| **Payments** | Razorpay payment field with server-side order creation, signed checkout, signature verification, and webhook reconciliation |
| **Subscriptions** | Recurring Razorpay Pro plans — profile-page upgrade flow, cancellation, plan status badges, admin visibility |
| **Responses** | Real-time response ledger with analytics views and export |
| **Automation** | Per-form webhooks (signed with HMAC), SMTP email notifications |
| **Sharing** | Share dialog (link / QR / embed code), `embed.js` script embed, iframe embed, custom domains |
| **Templates & Explore** | Seed template catalog, explore page, publish/unpublish workflow |
| **Auth & Admin** | Email/password + Google OAuth (better-auth), cookie sessions, role-gated admin panel via `ADMIN_EMAILS` |
| **Security & UX** | Cloudflare Turnstile bot protection, dark mode, code-split routes, responsive layouts |

## Tech Stack

| Layer | Technology |
|---|---|
| **Monorepo** | Turborepo, pnpm (`pnpm@9`) |
| **Frontend** (`apps/web`) | Vite 6, React 19, React Router 7, Tailwind CSS v4, Radix UI, TanStack Query, tRPC client |
| **API** (`apps/server`) | Express 5, tRPC 11, trpc-to-openapi, Scalar API reference, Multer uploads |
| **Database** | PostgreSQL + Drizzle ORM (migrations + drizzle-kit studio) |
| **Auth** | better-auth (email/password + Google OAuth) |
| **Payments** | Razorpay (orders, subscriptions, webhooks) |
| **Email** | Nodemailer (SMTP) |
| **Hosting** | Vercel (frontend), Render (API + database) |

## Architecture

```
                    ┌─────────────────────────────┐
  Browser  ───────▶ │  apps/web (Vite + React)    │
  (public form,     │  dashboard · builder · admin│
   dashboard,       └──────────────┬──────────────┘
   landing)                         │  VITE_API_URL (trpc + auth)
                    ┌──────────────▼──────────────┐
                    │  apps/server (Express)       │
                    │  /trpc · /auth · /api/payments│
                    │  /openapi.json · /docs       │
                    └──────┬──────────────┬────────┘
                           │              │
                   ┌───────▼──────┐  ┌────▼────────────┐
                   │  PostgreSQL  │  │ Razorpay        │
                   │  (Drizzle)   │  │ + external hooks│
                   └──────────────┘  └─────────────────┘
```

- tRPC routers live in `packages/api` and are mounted by `apps/server` on `/trpc` (JSON-RPC) and `/api` (OpenAPI).
- better-auth endpoints are served at `/auth/*` on the API origin and consumed with `credentials: "include"`.
- Razorpay pushes payment and subscription events to `POST /api/payments/webhook`, signature-verified before any database change.

## Getting Started

### Prerequisites

| Requirement | Version |
|---|---|
| Node.js | 18+ (20 LTS recommended) |
| pnpm | 9.x (`npm i -g pnpm@9`) |
| PostgreSQL | 14+ |

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Fill in at least the required values (see [Configuration Reference](#configuration-reference)).

### 3. Run database migrations

```bash
pnpm db:migrate
```

Seed the template catalog and the 60 built-in themes:

```bash
pnpm --filter @repo/db db:seed
```

### 4. Start development servers

```bash
pnpm dev
```

| URL | What |
|---|---|
| http://localhost:3000 | Formly frontend (Vite) |
| http://localhost:8000 | Formly API (Express) |
| http://localhost:8000/docs | OpenAPI reference (Scalar) |
| http://localhost:8000/openapi.json | OpenAPI document |

## Configuration Reference

All configuration is loaded via `.env` at the repo root (workspaces share it through `dotenv`).

### Required

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | Secret used to sign auth tokens (min 16 chars) |
| `BETTER_AUTH_URL` | Canonical URL of the API (e.g. `https://api.example.com`) |
| `BASE_URL` | Public API base URL (same as `BETTER_AUTH_URL` in production) |
| `FRONTEND_URL` | Public frontend origin (must match the browser origin) |
| `VITE_API_URL` | Frontend build-time: tRPC endpoint of the API (e.g. `https://api.example.com/trpc`) |
| `PORT` | API port (default `8000`) |
| `NODE_ENV` | `development` or `prod` — CORS is only enabled when **not** `prod` |

### Enterprise operations

- Enterprise SAML SSO is configured per account (this project does not have an organization or membership model). An existing Formly account must publish the DNS TXT challenge shown in Profile before SSO sign-in is enabled. New account creation through SSO is disabled.
- Audit events are recorded for successful Enterprise tRPC mutations. Audit records and expired form drafts are removed by the API server's daily retention sweeper; audit records are retained for 90 days and drafts expire after 90 days.
- Analytics charts receive PostgreSQL notification events over server-sent events, with periodic polling retained as a fallback. The API server therefore needs a PostgreSQL connection that supports `LISTEN`/`NOTIFY`.
- Run `pnpm --filter @repo/db db:seed` after migrations to populate the full built-in theme catalog. Users can share and duplicate themes through the builder's theme editor.
- No dedicated success-manager service or 99.9% uptime SLA is provided.

### Optional (leave empty to disable the feature)

| Variable | Purpose |
|---|---|
| `ADMIN_EMAILS` | Comma-separated emails granted admin access |
| `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET` | Google OAuth sign-in |
| `TURNSTILE_SECRET_KEY` / `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile bot protection |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Razorpay test/live keys |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook signature secret |
| `RAZORPAY_PRO_PLAN_ID` | Razorpay plan ID used for Pro subscriptions |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | Email notifications |

> `VITE_*` variables are inlined into the frontend bundle at build time — changing them requires a frontend rebuild/redeploy.
>
> For local development, keep `BETTER_AUTH_URL` and `BASE_URL` set to the API origin (for example, `http://localhost:8000`). Only `VITE_API_URL` includes the `/trpc` suffix.

## Available Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Watch-mode dev servers for web + API |
| `pnpm build` | Build all apps and packages |
| `pnpm lint` | Lint all apps and packages |
| `pnpm check-types` | Typecheck all apps and packages |
| `pnpm format` | Format code with Prettier |
| `pnpm db:migrate` | Apply database migrations |
| `pnpm db:generate` | Generate migrations from schema changes |
| `pnpm db:seed` | Seed the template catalog and built-in theme catalog |
| `pnpm --filter @repo/db dev` | Open Drizzle Studio (DB browser) |

## Webhooks

### Form webhooks

Outbound notifications configured per form. Requests are signed:

```
x-formly-signature: sha256=<hmac-sha256(secret, body)>
User-Agent: Formly-Webhooks/1.0
```

### Razorpay webhooks

Razorpay pushes events to `POST /api/payments/webhook` at the API origin. Every payload is verified against `RAZORPAY_WEBHOOK_SECRET`, then applied:

| Event | Effect |
|---|---|
| `payment.captured` / `payment.authorized` / `order.paid` | Mark submission as paid |
| `payment.failed` | Mark submission as failed |
| `payment.refunded` / `refund.processed` | Mark submission as refunded |
| `subscription.activated` | Upgrade user plan → `pro` |
| `subscription.cancelled` / `completed` / `halted` / `paused` | Downgrade user plan → `free` |

## Deployment

Formly is deployed as **two stateless services + one managed database**.

### Option A: Render + Vercel (recommended)

**1. Database — Render**

Create a PostgreSQL instance. Keep both connection strings:

- **Internal URL** → used by the API service
- **External URL** → used only for running migrations from your machine

**2. API — Render Web Service**

Use the repository root as the Render Root Directory so pnpm can see the
workspace manifest and lockfile.

| Setting | Value |
|---|---|
| Root Directory | `.` (repository root) |
| Build Command | `pnpm install --frozen-lockfile && pnpm --filter @repo/server build` |
| Start Command | `pnpm --filter @repo/server start` |
| Node version | 22 or newer |

The server package already has `build` and `start` scripts. Its `tsup`
configuration bundles `@repo/*` workspace dependencies into `dist`, so this
build command includes the API's workspace packages without separate package
build scripts.

**3. Backend environment — Render**

Required for this deployment:

```
DATABASE_URL=<Neon PostgreSQL URL>
BETTER_AUTH_SECRET=<random secret, at least 32 characters>
BETTER_AUTH_URL=https://<api>.onrender.com
BASE_URL=https://<api>.onrender.com
FRONTEND_URL=https://<frontend>.vercel.app
NODE_ENV=prod
AUTH_COOKIE_SAME_SITE=none
TRUST_PROXY=1
```

Render supplies `PORT`. `AUTH_COOKIE_SAME_SITE=none` is needed for auth
cookies between the separate Vercel and Render sites. `TRUST_PROXY=1` enables
the single Render proxy hop for client IP handling. Keep `AUTH_COOKIE_DOMAIN`
unset for the default separate Vercel and Render domains.

Backend environment variables:

| Variable(s) | Required? | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | Neon PostgreSQL connection |
| `BETTER_AUTH_SECRET` | Yes | Auth signing/encryption secret; at least 32 characters |
| `BETTER_AUTH_URL` | Yes | Public API origin used by Better Auth |
| `BASE_URL` | Yes | Public API origin used to build absolute URLs |
| `FRONTEND_URL` | Yes | Vercel origin allowed by CORS and auth |
| `NODE_ENV` | Yes | Set to `prod` (the value accepted by the shared service/logger config) |
| `AUTH_COOKIE_SAME_SITE` | Yes for separate Vercel/Render domains | Set to `none` for cross-site auth cookies |
| `PORT` | Platform-provided | Render sets this; the server falls back to `8000` locally |
| `TRUST_PROXY` | Recommended | Set to `1` on Render for client IP handling |
| `CORS_EXTRA_ORIGINS`, `AUTH_COOKIE_DOMAIN` | No | Additional allowed origins; shared cookie domain only for matching subdomains |
| `ADMIN_EMAILS` | No | Comma-separated admin accounts |
| `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` | No | Enable Google sign-in when both are set |
| `TURNSTILE_SECRET_KEY` or `TURNSTILE_DISABLED` | One is needed for production form submissions | Use the secret with the Vite site key, or explicitly set `TURNSTILE_DISABLED=true` |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_PRO_PLAN_ID` | No | Needed only when Razorpay payments/subscriptions are enabled |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | No | Configure these to enable email; port defaults to `587` |
| `FORGOT_PASSWORD_ENABLED`, `REQUIRE_EMAIL_VERIFICATION` | No | Email/auth feature flags; default to `true` and `false` respectively |
| `UPLOADS_DIR`, `UPLOAD_SIGNING_SECRET`, `UPLOAD_SWEEP_GRACE_HOURS`, `UPLOAD_SWEEP_INTERVAL_MS` | No | Upload path/signing and orphan cleanup; see the disk warning below |
| `DOMAIN_VERIFICATION_DNS_TARGET`, `DOMAIN_VERIFICATION_TXT_PREFIX` | No | Custom-domain verification; TXT prefix defaults to `_formly` |
| `WEBHOOK_WORKER_INTERVAL_MS`, `WEBHOOK_RETRY_BASE_MS`, `WEBHOOK_RETRY_MAX_MS`, `WEBHOOK_MAX_ATTEMPTS`, `WEBHOOK_AUTO_DISABLE_FAILURES`, `WEBHOOK_RETENTION_DAYS` | No | Outgoing webhook retry/retention settings |
| `DATA_RETENTION_INTERVAL_MS`, `AUDIT_LOG_RETENTION_DAYS` | No | Draft and audit cleanup; defaults to daily and 90 days |
| `SUBSCRIPTION_SYNC_STALE_MS`, `LOGGER_LEVEL` | No | Subscription-sync age and log verbosity |

Frontend Vercel build-time variables:

| Variable | Required? | Purpose |
|---|---|---|
| `VITE_API_URL` | Yes | API tRPC URL, including `/trpc` |
| `VITE_TURNSTILE_SITE_KEY` | Only when `TURNSTILE_SECRET_KEY` is configured | Public Turnstile widget key |

**4. Frontend — Vercel**

| Setting | Value |
|---|---|
| Root Directory | `apps/web` |
| Install Command | `pnpm install --frozen-lockfile` |
| Build Command | `pnpm --filter web build` |
| Output Directory | `dist` |

Enable the Vercel setting to include files outside the Root Directory, since
the app uses workspace packages. Set these Vercel build-time variables:

```
VITE_API_URL=https://<api>.onrender.com/trpc
VITE_TURNSTILE_SITE_KEY=<site key, or empty when Turnstile is disabled>
```

[`apps/web/vercel.json`](./apps/web/vercel.json) rewrites client-side routes to
`/index.html`, so direct links and refreshes such as `/dashboard` work.

**5. Database migrations — run once from your machine**

```powershell
$env:DATABASE_URL = Read-Host 'Paste Neon direct PostgreSQL connection string'
pnpm --filter @repo/db db:migrate
```

**6. Post-deploy integration**

| Service | URL |
|---|---|
| Razorpay webhook | `https://<api>.onrender.com/api/payments/webhook` (payment and subscription events) |
| Google OAuth redirect URI | `https://<api>.onrender.com/auth/callback/google` |
| Turnstile widget | Allow the frontend hostname |

### Render's ephemeral filesystem

Form attachments are written by `POST /upload` to `UPLOADS_DIR` (default
`./uploads`); profile images are written under `UPLOADS_DIR/avatars`. Render's
local filesystem is not permanent, so files can disappear across deploys or
restarts while their database metadata and links remain. Use a Render
persistent disk mounted at `UPLOADS_DIR`, or move these uploads to object
storage before relying on them in production.

### Localhost defaults

The code has local-development fallbacks such as `http://localhost:8000` for
`VITE_API_URL`, `BASE_URL`, and `BETTER_AUTH_URL`, and `http://localhost:3000`
for `FRONTEND_URL`. They are appropriate locally but will point deployed
browsers/server links back at the visitor's own computer if production
environment variables are missing. Configure the production URLs above.

## Project Structure

```
├── apps/
│   ├── web/                 # Vite + React frontend (landing, builder, dashboard, admin)
│   └── server/              # Express + tRPC API (port 8000)
├── packages/
│   ├── api/                 # tRPC routers (builder, public, payment, subscription, admin, ...)
│   ├── db/                  # Drizzle schema, migrations, seed templates
│   ├── services/            # better-auth config, Nodemailer email
│   ├── logger/              # shared logger
│   └── config/              # shared ESLint / TypeScript configs
├── docs/
│   └── backend-design.md    # architecture & API design notes
├── .env.example             # reference environment file
└── README.md
```

## License

Private project.