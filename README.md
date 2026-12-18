# Formly

**Build forms, publish them anywhere, and understand every response.**

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![tRPC](https://img.shields.io/badge/tRPC-11-2596BE)](https://trpc.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.45-C5F74F?logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![better-auth](https://img.shields.io/badge/better--auth-1.7-111111)](https://www.better-auth.com/)
[![Razorpay](https://img.shields.io/badge/Razorpay-Checkout-0C2451)](https://razorpay.com/)
[![Turborepo](https://img.shields.io/badge/Turborepo-2-EF4444?logo=turborepo&logoColor=white)](https://turborepo.com/)
[![pnpm](https://img.shields.io/badge/pnpm-9-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)

---

## Live Demo & Screenshots

**Live demo:** _TODO: add the deployed URL here._

| Landing page | Form builder |
| --- | --- |
| _TODO: add `docs/screenshots/landing-page.png`_ | _TODO: add `docs/screenshots/form-builder.png`_ |
| **Dashboard** | **Explore page** |
| _TODO: add `docs/screenshots/dashboard.png`_ | _TODO: add `docs/screenshots/explore.png`_ |

---

## Overview

Formly is a full-stack form builder SaaS packaged as a pnpm + Turborepo monorepo. A React single-page app talks to a typed tRPC and OpenAPI API backed by PostgreSQL and Drizzle ORM. Users design forms in a drag-and-drop builder, publish them as links, embeds, or custom domains, collect responses and Razorpay payments, analyze results in real time, and manage plans, templates, webhooks, and account security. It targets individuals and teams that need surveys, registrations, feedback, and payment-enabled forms without relying on an external form service.

---

## Key Features

- **Form builder:** drag-and-drop editing with `@dnd-kit`, debounced autosave, live preview, field inspector with validation rules, and version history snapshots that can be restored.
- **17 field types:** short text, long text, email, number, single select, multi select, checkbox, radio, rating, scale, date, time, phone, URL, file upload, Razorpay payment, and page break.
- **Layout and logic:** all-on-one-page, one-question-at-a-time, or page-per-section modes; optional start and end screens; conditional show-if rules, page jumps, and jump-to-submit actions.
- **Design and themes:** theme picker and custom theme editor, 60 seeded built-in themes across 8 categories, plus create/update/delete for user-owned themes.
- **Sharing and publishing:** publish/unpublish, clone, archive/restore; public link at `/form/:slug` (alias `/f/:slug`); QR code PNG download; iframe and `/embed.js` script embeds; public (listed on Explore) or unlisted visibility; custom domains with DNS TXT/CNAME verification.
- **Public form experience:** password gate, open/close schedule, response target and hard limit, multiple-response switch, enable/disable response editing via edit link, save-and-continue-later drafts bound to the browser (90-day retention), email confirmation, Turnstile and honeypot bot protection, file uploads, and payment checkout.
- **Responses:** paginated ledger with answer search, response detail view, star/notes/tags, editing of mutable answers, deletion, CSV export, and uploaded-file listings.
- **Analytics:** views, responses, completion rate, average completion time, daily trends, device/browser breakdowns, per-field breakdowns, and drop-off funnel; charts use Recharts and update over Server-Sent Events with polling fallback.
- **Webhooks and email:** per-form webhooks for `response.created`, `response.updated`, `payment.paid`, `payment.refunded`, `form.published`, `form.unpublished`, `draft.saved`, and a wildcard; timestamped HMAC-SHA256 signatures, retries with exponential backoff, dead-lettering, auto-disable after failures, delivery log with redeliver/resign, secret rotation, and test/preview tools. SMTP powers owner notifications, respondent confirmations, email verification, and password reset.
- **Payments and plans:** Razorpay Checkout for payment fields and plan purchases with server-side signature verification and idempotent webhook reconciliation; full or partial refunds from the per-form payments page; Pro subscriptions via a Razorpay plan ID; Free/Pro/Enterprise catalogue priced in INR or USD, monthly or yearly (20% yearly discount shown in UI); billing history, HTML invoices, pending-payment retry, cancellation, plan expiry, and server-enforced plan entitlements and usage limits.
- **Templates and Explore:** 25 seeded templates across 9 categories with search, category filter, preview, and one-click "use template"; Explore gallery of published public forms with search, theme filters, pagination, and admin-curated featured forms.
- **Dashboard:** forms table with counts, search, status filter, sorting, archived toggle, bulk archive/restore/delete, and per-form actions for builder, share, responses, analytics, payments, publish/unpublish, clone, archive/restore, and delete.
- **Account and profile:** profile details, avatar upload (JPG/PNG/WebP, max 2 MB), notification preferences, email verification, billing tab, password/security settings, active-session management, JSON data export, account deletion, and Enterprise SAML SSO setup with the recent audit log.
- **Auth and security:** better-auth email/password with optional Google OAuth and SAML SSO, cookie sessions, allowed-origin enforcement, CORS, security headers, database-backed rate limiting, Turnstile, signed upload URLs, and upload/data-retention sweepers.
- **Admin panel:** platform stats; user management (role, plan, verify, suspend, password reset, delete); form management (feature/unfeature for Explore, unpublish, delete, Explore view); and template CRUD.
- **Developer platform:** typed tRPC API, OpenAPI REST endpoints generated from tRPC metadata at `/api`, interactive Scalar reference at `/docs`, an in-app docs page, shared Zod validators, and Drizzle migrations/seeds.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** (`apps/web`) | React 19, Vite 6, TypeScript, React Router 7, Tailwind CSS v4, Radix UI primitives, TanStack Query v5, tRPC React client, dnd-kit, React Hook Form + Zod, Recharts, qrcode.react, lucide-react, sonner |
| **Backend** (`apps/server`, `packages/api`) | Node.js, Express 5, tRPC 11, trpc-to-openapi, Scalar API Reference, Zod 4, Multer, Nodemailer, tsup, tsx |
| **Database** (`packages/db`) | PostgreSQL 15 (Docker Compose for local development), Drizzle ORM 0.45, drizzle-kit migrations and Drizzle Studio |
| **Auth** | better-auth with the Drizzle adapter, email/password, optional Google OAuth, `@better-auth/sso` SAML, cookie sessions, database-backed rate limiting |
| **Payments & integrations** | Razorpay Checkout, Orders, Subscriptions and signed webhooks; Cloudflare Turnstile; SMTP email; outbound HMAC-signed webhooks |
| **Deployment & tooling** | pnpm 9 workspaces, Turborepo 2, ESLint 9, Prettier, dotenv-cli, Vercel (frontend SPA rewrites in `apps/web/vercel.json`), Render (API), Docker Compose (local PostgreSQL) |

---

## Project Structure

```text
.
|-- apps/
|   |-- web/                  # React + Vite frontend: landing, builder, dashboard, Explore, admin
|   `-- server/               # Express API host: /trpc, /api, /auth, uploads, payments, SSE
|-- packages/
|   |-- api/                  # tRPC routers, OpenAPI route metadata, tRPC client, shared helpers
|   |-- db/                   # Drizzle schema/models, 28 migrations, seeds, seed data
|   |-- services/             # better-auth config, email, CORS/origins, rate limit, Turnstile, signing
|   |-- validators/           # Shared Zod schemas: fields, conditional logic, templates, webhooks
|   |-- logger/               # Shared logger and logger env config
|   `-- config/               # Shared ESLint and TypeScript configs
|-- scripts/                  # Helper scripts (e.g. CORS verification)
|-- docker-compose.yml        # Local PostgreSQL 15 service (user/pass: postgres, db: dev)
|-- .env.example              # Environment template
|-- setup.sh                  # Env bootstrap/linking helper for Unix-like shells
|-- turbo.json                # Turborepo task pipeline
|-- pnpm-workspace.yaml       # pnpm workspace definition
`-- package.json              # Root scripts and tooling
```

---

## Getting Started

### Prerequisites

| Requirement | Version |
| --- | --- |
| Node.js | 22+ (required by the API package; root declares `>=18`) |
| pnpm | 9.x (`npm i -g pnpm@9`) |
| PostgreSQL | 14+ (Docker Compose provides PostgreSQL 15) |
| Docker (optional) | For the bundled local PostgreSQL service |

### 1. Clone the repository

```bash
git clone https://github.com/<your-github-username>/formly.git
cd formly
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Environment setup

```bash
cp .env.example .env
```

Set at least `DATABASE_URL` and `BETTER_AUTH_SECRET` (32+ characters). Vite and Drizzle Kit read `.env` from their own package folders, so copy the root file into both after editing:

```bash
cp .env apps/web/.env
cp .env packages/db/.env
```

On Windows PowerShell, use `Copy-Item .env.example .env`, `Copy-Item .env apps/web/.env`, and `Copy-Item .env packages/db/.env`. `setup.sh` can automate the copy/linking on Unix-like shells. The server dev script and root `pnpm dev` load the root `.env` directly via `dotenv-cli`.

#### Core variables

| Variable | Placeholder | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/dev` | Required. PostgreSQL connection string. |
| `BETTER_AUTH_SECRET` | `<random-secret-at-least-32-characters>` | Required. Signs auth tokens; must be 32+ chars and not a known placeholder. |
| `BETTER_AUTH_URL` | `http://localhost:8000` | Public API origin used by better-auth. Set to the deployed HTTPS API URL in production. |
| `BASE_URL` | `http://localhost:8000` | Public API origin used in the OpenAPI document and absolute links. |
| `FRONTEND_URL` | `http://localhost:3000` | Allowed browser origin(s); comma-separated list accepted. Required in production. |
| `NODE_ENV` | `development` | `development` or `prod` (use `prod` for deployment). |
| `PORT` | `8000` | API port. Render supplies this in production. |
| `AUTH_COOKIE_SAME_SITE` | `lax` | `lax`, `strict`, or `none`. Use `none` for cross-site HTTPS frontend/API domains. |
| `AUTH_COOKIE_DOMAIN` | `.example.com` | Optional. Set when frontend and API share a parent domain. |
| `TRUST_PROXY` | `x-forwarded-for` | Optional. Proxy header carrying the real client IP. Any non-empty value also enables Express `trust proxy` (one hop). |
| `CORS_EXTRA_ORIGINS` | `https://docs.example.com` | Optional. Comma-separated additional allowed origins. |
| `VITE_API_URL` | `http://localhost:8000/trpc` | Frontend tRPC endpoint, including `/trpc`. Build-time variable. |
| `VITE_TURNSTILE_SITE_KEY` | `<turnstile-site-key>` | Optional. When set, renders the Turnstile widget on public forms. Build-time variable. |

#### Optional integration variables

| Variable | Placeholder | Notes |
| --- | --- | --- |
| `ADMIN_EMAILS` | `admin@example.com,ops@example.com` | Optional. Comma-separated emails granted admin access. |
| `GOOGLE_OAUTH_CLIENT_ID` | `<google-client-id>.apps.googleusercontent.com` | Optional. Enables Google sign-in with the secret below. |
| `GOOGLE_OAUTH_CLIENT_SECRET` | `<google-client-secret>` | Optional. Google OAuth secret. |
| `TURNSTILE_SECRET_KEY` | `<turnstile-secret-key>` | Optional locally (development skips the check when unset). Production requires this or `TURNSTILE_DISABLED=true`. |
| `TURNSTILE_DISABLED` | `true` | Set `true` to explicitly disable Turnstile verification when no secret is configured. |
| `RAZORPAY_KEY_ID` | `rzp_test_xxxxxxxxxxxxxx` | Optional. Razorpay key ID for form payments and plan purchases. |
| `RAZORPAY_KEY_SECRET` | `<razorpay-key-secret>` | Optional. Razorpay key secret. |
| `RAZORPAY_WEBHOOK_SECRET` | `<razorpay-webhook-secret>` | Optional. Verifies `POST /api/payments/webhook` signatures. |
| `RAZORPAY_PRO_PLAN_ID` | `plan_xxxxxxxxxxxxxx` | Optional. Razorpay plan ID used for Pro subscriptions. |
| `SMTP_HOST` | `smtp.example.com` | Optional. Email is disabled when unset. |
| `SMTP_USER` | `user@example.com` | Optional. SMTP username. |
| `SMTP_PASSWORD` | `<smtp-password>` | Optional. SMTP password. |
| `EMAIL_FROM` | `Formly <no-reply@example.com>` | Optional. Defaults to `SMTP_USER` when it is an email, otherwise `Formly <noreply@formly.app>`. |
| `UPLOAD_SIGNING_SECRET` | `<random-secret>` | Optional. Signs upload download URLs; falls back to `BETTER_AUTH_SECRET`. |
| `DOMAIN_VERIFICATION_DNS_TARGET` | `cname.formly.example.com` | Optional. CNAME target shown for custom-domain setup; omit to offer TXT verification only. |

#### Optional tuning variables (defaults used when omitted)

| Variable | Placeholder | Notes |
| --- | --- | --- |
| `SMTP_PORT` | `587` | SMTP port; port `465` uses implicit TLS. |
| `FORGOT_PASSWORD_ENABLED` | `true` | Shows/enables forgot-password flow when SMTP is configured. |
| `REQUIRE_EMAIL_VERIFICATION` | `false` | Requires email verification before sign-in. |
| `DOMAIN_VERIFICATION_TXT_PREFIX` | `_formly` | Subdomain prefix for custom-domain TXT challenges. |
| `UPLOADS_DIR` | `./uploads` | Upload storage directory (relative to the API process; `apps/server/uploads` in dev). |
| `UPLOAD_SWEEP_GRACE_HOURS` | `24` | Hours an unclaimed upload is kept before cleanup. |
| `UPLOAD_SWEEP_INTERVAL_MS` | `3600000` | Sweeper interval in ms; `0` disables the sweeper. |
| `WEBHOOK_WORKER_INTERVAL_MS` | `15000` | Webhook retry worker interval in ms; `0` disables it. |
| `WEBHOOK_RETRY_BASE_MS` | `15000` | First retry delay in ms; doubles per attempt. |
| `WEBHOOK_RETRY_MAX_MS` | `3600000` | Maximum retry backoff in ms. |
| `WEBHOOK_MAX_ATTEMPTS` | `5` | Attempts before a delivery is dead-lettered. |
| `WEBHOOK_AUTO_DISABLE_FAILURES` | `25` | Consecutive failures before disabling a webhook; `0` never disables. |
| `WEBHOOK_RETENTION_DAYS` | `30` | Days settled deliveries are retained. |
| `DATA_RETENTION_INTERVAL_MS` | `86400000` | Cleanup sweep interval for expired drafts and old audit records in ms; `0` disables it. |
| `AUDIT_LOG_RETENTION_DAYS` | `90` | Days Enterprise audit records are kept. |
| `SUBSCRIPTION_SYNC_STALE_MS` | `300000` | Age in ms after which subscription state is treated as stale and reconciled. |
| `LOGGER_LEVEL` | `error` | `error`, `info`, or `debug`. Defaults to `debug` in development and `error` otherwise. |

> `VITE_*` values are inlined into the frontend bundle at build time; changing them requires a frontend rebuild/redeploy.

### 4. Start PostgreSQL

Use the bundled service (credentials match the placeholder `DATABASE_URL`):

```bash
docker compose up -d postgresdb
```

Or point `DATABASE_URL` at any PostgreSQL 14+ database.

### 5. Run migrations and seed data

```bash
pnpm db:migrate
pnpm --filter @repo/db db:seed
```

The seed command upserts plan prices and adds the 60 built-in themes, 25 templates, and 6 Explore demo forms. It is safe to re-run.

### 6. Run the frontend and backend

Combined development (both apps via Turborepo):

```bash
pnpm dev
```

Or run each app separately:

```bash
# Backend (Express + tRPC + OpenAPI)
pnpm --filter @repo/server dev

# Frontend (Vite)
pnpm --filter web dev
```

| URL | Service |
| --- | --- |
| `http://localhost:3000` | Frontend (Vite dev server) |
| `http://localhost:8000` | Backend API |
| `http://localhost:8000/docs` | Interactive API reference (Scalar) |
| `http://localhost:8000/openapi.json` | OpenAPI document |
| `http://localhost:8000/health` | Liveness check |
| `http://localhost:8000/ready` | Readiness check (verifies database connectivity) |

Other useful root commands:

| Command | Description |
| --- | --- |
| `pnpm build` | Build all apps and packages |
| `pnpm lint` | Lint all apps and packages |
| `pnpm check-types` | Type-check all apps and packages |
| `pnpm format` | Format code with Prettier |
| `pnpm db:migrate` | Apply migrations |
| `pnpm db:generate` | Generate migrations from schema changes |
| `pnpm --filter @repo/db db:seed` | Seed prices, themes, templates, and demo forms |
| `pnpm --filter @repo/db dev` | Open Drizzle Studio |
| `pnpm --filter @repo/server test` | Run the server CORS tests |

### Production build and deployment notes

- Build everything with `pnpm build`; the API starts from its bundled output with `pnpm --filter @repo/server start` (Node 22+).
- **Frontend (Vercel):** deploy from the repository root or `apps/web` (include workspace packages outside the root directory), build with `pnpm --filter web build`, output `dist`. `apps/web/vercel.json` rewrites all routes to `/index.html` for SPA routing. Set `VITE_API_URL` (and `VITE_TURNSTILE_SITE_KEY` if used) at build time.
- **API (Render or similar):** build with `pnpm install --frozen-lockfile && pnpm --filter @repo/server build` and start with `pnpm --filter @repo/server start`; use Node 22+. Set `NODE_ENV=prod`, HTTPS `BETTER_AUTH_URL`/`BASE_URL`, `FRONTEND_URL` to the frontend origin, and `AUTH_COOKIE_SAME_SITE=none` when frontend and API are on different sites. Set `TRUST_PROXY=x-forwarded-for` behind a proxy.
- Run hosted migrations from your machine or a release job with `DATABASE_URL` pointing at the hosted database: `pnpm --filter @repo/db db:migrate`.
- Configure integrations against the public URLs: Razorpay webhook `https://<api-host>/api/payments/webhook` and Google OAuth redirect URI `https://<api-host>/auth/callback/google`.
- Uploads and avatars are stored on disk under `UPLOADS_DIR`; hosts with ephemeral filesystems (such as Render) need a persistent disk mounted there or object storage.
- The server needs PostgreSQL `LISTEN`/`NOTIFY` support for live analytics events (with polling as fallback).

---

## API Overview

- REST endpoints generated via `trpc-to-openapi` are mounted under `/api` (base URL `BASE_URL + "/api"`); the OpenAPI document is at `/openapi.json` and the Scalar UI is at `/docs`.
- The same router is available as typed tRPC procedures at `/trpc` (the UI uses tRPC-only procedures for builder autosave/version history, drafts, response reopening, and SAML SSO setup).
- better-auth handles `/auth/*` (for example `POST /auth/sign-in/email`); sessions use cookies, so browser requests send credentials.
- Standalone Express routes handle `GET /health`, `GET /ready`, `POST /upload`, `GET /uploads/*`, `GET /uploads/avatars/*`, `POST|DELETE /api/profile/avatar`, `POST /api/profile/delete-account`, `POST /api/payments/create-order|verify|webhook`, and the SSE stream `GET /api/analytics/:formId/events`.

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/auth/sign-up/email`, `/auth/sign-in/email` | Register or sign in with email/password (better-auth) |
| `POST` | `/auth/sign-out` | Sign out the current session (also `POST /api/auth/sign-out`) |
| `GET` | `/auth/callback/google` | Google OAuth callback (when configured) |
| `GET` | `/api/auth/config` | Public auth feature flags (email verification, forgot password) |
| `GET` | `/api/auth/session` | Current session and user |
| `POST` | `/api/auth/verification-email`, `/api/auth/forgot-password`, `/api/auth/reset-password` | Resend verification, request reset, reset password |
| `POST` | `/api/auth/change-password` | Change password |
| `GET` | `/api/auth/sessions` | List active sessions |
| `POST` / `DELETE` | `/api/auth/sessions/{sessionId}/revoke`, `/api/auth/sessions/revoke-others`, `/api/sessions/{sessionId}`, `/api/sessions/others` | Revoke one, many, or all other sessions |
| `GET` | `/api/profile/export` | Export the account's data as JSON |
| `PATCH` | `/api/profile` | Update profile details |
| `GET` / `PATCH` | `/api/profile/notifications` | Read or update notification preferences |
| `POST` / `DELETE` | `/api/profile/avatar` | Upload/replace or remove the profile avatar |
| `POST` | `/api/auth/delete-account` | Delete the signed-in account (raw alias: `POST /api/profile/delete-account`) |
| `POST` | `/api/forms` | Create a form |
| `GET` | `/api/forms` | List the signed-in user's forms with counts |
| `GET` | `/api/forms/{id}` | Get a form with fields, theme, and settings |
| `GET` | `/api/forms/slug/{slug}` | Get an owned form by slug |
| `PATCH` | `/api/forms/{id}` | Update form metadata, settings, visibility, or theme |
| `DELETE` | `/api/forms/{id}` | Delete a form |
| `POST` | `/api/forms/{id}/publish`, `/unpublish`, `/clone`, `/archive`, `/restore` | Publish, unpublish, duplicate, archive, or restore a form |
| `GET` | `/api/forms/check-slug/{slug}`, `/api/forms/check-domain/{domain}` | Check slug or custom-domain availability |
| `GET` | `/api/forms/{id}/domain` | Get the custom-domain verification challenge and required DNS records |
| `POST` | `/api/forms/{id}/domain/verify`, `/domain/confirm`, `/domain/remove` | Request/refresh verification, check DNS and confirm, or remove the domain |
| `POST` | `/api/fields` | Add a field |
| `PATCH` / `DELETE` | `/api/fields/{id}` | Update or delete a field |
| `POST` | `/api/fields/reorder` | Reorder fields |
| `GET` | `/api/public/forms/{slug}` | Load a published form by slug for rendering (password required when protected; custom domains resolve via tRPC `public.resolveDomain`) |
| `POST` | `/api/public/forms/{slug}/responses` | Submit a response |
| `GET` | `/api/explore/forms` | List published public forms on Explore |
| `GET` | `/api/responses` | Paginated response ledger |
| `GET` | `/api/responses/csv` | Export responses as CSV |
| `PATCH` / `DELETE` | `/api/responses/{id}` | Update response metadata/answers or delete a response |
| `GET` | `/api/responses/{formId}/uploads` | List uploaded files attached to a form's responses |
| `GET` | `/api/analytics/{formId}` | Views, responses, completion rate, average completion time, trends, device/browser breakdown |
| `GET` | `/api/analytics/{formId}/fields`, `/dropoff` | Per-field answer breakdown; drop-off funnel |
| `GET` | `/api/analytics/:formId/events` | Server-Sent Events stream for live analytics (Express) |
| `GET` | `/api/usage/me` | Current plan usage counters |
| `GET` | `/api/templates`, `/api/templates/{id}` | List/filter templates; get template detail |
| `POST` | `/api/templates/{id}/use` | Create a new form from a template |
| `GET` / `POST` | `/api/themes` | List themes or create a custom theme |
| `PATCH` / `DELETE` | `/api/themes/{id}` | Update or delete a custom theme |
| `GET` | `/api/plans` | Plan catalogue, prices, and entitlements |
| `POST` | `/api/plans/billing-currency` | Save billing currency preference (INR or USD) |
| `POST` | `/api/payments/create-order` | Create a Razorpay order for a payment field or plan checkout |
| `POST` | `/api/payments/verify` | Verify a Razorpay checkout signature for a plan purchase |
| `POST` | `/api/payments/webhook` | Razorpay webhook receiver (signature-verified, idempotent) |
| `GET` | `/api/payments` | Per-form payment ledger (owner only) |
| `POST` | `/api/payments/refund` | Full or partial Razorpay refund (owner or admin) |
| `GET` | `/api/payments/plans/history`, `/api/billing/payments` | Plan payment history for the signed-in user |
| `GET` | `/api/billing/payments/{id}/invoice` | Generate an HTML invoice for a paid purchase |
| `POST` | `/api/billing/payments/{id}/retry` | Retry a pending plan payment |
| `GET` | `/api/subscriptions/me` | Current Razorpay subscription state |
| `POST` | `/api/subscriptions/pro`, `/verify-payment`, `/sync`, `/cancel` | Start Pro subscription, verify payment, sync state, or cancel |
| `GET` / `POST` | `/api/webhooks` | List or create per-form webhooks |
| `PATCH` / `DELETE` | `/api/webhooks/{id}` | Update or delete a webhook |
| `GET` | `/api/webhooks/{id}/secret`, `/api/webhooks/{id}/deliveries` | Reveal signing secret; list deliveries |
| `POST` | `/api/webhooks/{id}/rotate-secret`, `/test`, `/api/webhooks/{webhookId}/deliveries/{deliveryId}/redeliver`, `/resign` | Rotate secret, send test event, redeliver, or re-sign a stored delivery |
| `GET` | `/api/webhook-events`, `/api/webhooks/preview` | Event catalogue; preview a signed payload |
| `POST` | `/upload` | Multipart upload for `file_upload` fields (Express; default 25 MB limit) |
| `GET` | `/uploads/:storedName`, `/uploads/avatars/:storedName` | Serve signed uploads and avatars (Express) |
| `GET` | `/api/admin/stats` | Platform stats |
| `GET` | `/api/admin/users` | Search/list users |
| `PATCH` | `/api/admin/users/{id}/role`, `/api/admin/users/{id}/plan` | Change a user's role or plan |
| `POST` | `/api/admin/users/{id}/verify`, `/suspend`, `/password` | Verify, suspend/unsuspend, or reset a user's password |
| `DELETE` | `/api/admin/users/{id}` | Delete a user |
| `GET` | `/api/admin/forms`, `/api/admin/explore` | All platform forms; Explore curation list |
| `PATCH` / `POST` / `DELETE` | `/api/admin/forms/{id}/featured`, `/api/admin/forms/{id}/unpublish`, `/api/admin/forms/{id}` | Feature/unfeature, unpublish, or delete a form |
| `GET` / `POST` | `/api/admin/templates` | List or create templates |
| `PATCH` / `DELETE` | `/api/admin/templates/{id}` | Update or delete a template |
| `GET` | `/api/audit` | Enterprise audit log |
| `GET` | `/health`, `/ready` | Liveness and database readiness checks (Express) |

---

## Database Schema

The schema lives in `packages/db/models/*`, is re-exported from `packages/db/schema.ts`, and is managed by 28 SQL migrations in `packages/db/drizzle/`. It contains 26 tables covering accounts, forms, responses, billing, and platform operations.

| Table(s) | Purpose | Key relationships |
| --- | --- | --- |
| `users` | Account profile, plan (`free`/`pro`/`enterprise`), role (`user`/`admin`), billing currency/cycle, plan status and expiry, notification preferences, suspension state | Parent of sessions, accounts, forms, custom themes, plan payments, usage counters, audit logs |
| `sessions`, `accounts`, `verifications`, `sso_provider` | better-auth session, OAuth account, verification token, and per-user SAML SSO provider records | `sessions` and `accounts` reference `users` (cascade delete) |
| `forms` | Form metadata, slug, status (`draft`/`published`/`unpublished`), visibility (`public`/`unlisted`), settings JSON (password hash, schedule, limits, notifications, screens, layout), custom domain and verification status, template category, featured flag | `ownerId` references `users`; `themeId` references `themes`; parent of fields, responses, views, payments, uploads, webhooks, versions, drafts, domain verification |
| `fields`, `field_options` | Ordered form fields using the 17-value `field_type` enum, validation/conditional-logic JSON; selectable options per field | Both reference `forms` and `fields` with cascade deletes; options cascade with their field |
| `responses`, `answers` | Submitted responses (timing, IP hash, device/browser, edit token, notes, tags, star) and per-field answer values | Responses reference `forms`; answers reference `responses` and `fields` with cascade deletes |
| `form_views` | View events for analytics (device, browser, timestamp) | References `forms` (cascade delete) |
| `themes` | 60 seeded built-in themes plus user-created themes: name, category (8-value enum), font, colors/background JSON, public flag | Optional `ownerId` references `users`; referenced by `forms.themeId` |
| `form_versions` | Named snapshots of form title, description, theme, settings, and fields JSON with a per-form version number | References `forms` (cascade delete) |
| `form_drafts` | Save-and-continue-later partial answers, resume token, current step, browser/visitor binding, expiry | References `forms` (cascade delete) |
| `domain_verifications` | DNS TXT/CNAME challenge token, status (`pending`/`verified`/`failed`), and expiry for custom domains | One per form; references `forms` (cascade delete) |
| `form_payments` | Razorpay orders for payment fields: amount/refunded amounts, currency, status (`created`/`paid`/`failed`/`refunded`), payment/order IDs | References `forms`, `fields`, and optionally `responses` |
| `form_file_uploads` | Uploaded file metadata (stored/original name, MIME type, size, uploader IP hash, field/response binding); unclaimed uploads are swept after a grace period | References `forms`, `fields`, and optionally `responses` |
| `form_webhooks`, `form_webhook_deliveries` | Per-form endpoints with subscribed events and signing secret; delivery attempts with status (`pending`/`success`/`retrying`/`dead`), response code, retry schedule, and stored body | Both reference `forms`; deliveries reference `form_webhooks` (cascade delete) |
| `plans`, `plan_prices` | Plan catalogue (`free`/`pro`/`enterprise`) with features/entitlements JSON; editable prices per plan and currency (`INR`/`USD`) for monthly and yearly totals | `plan_prices.planId` references `plans.key` (cascade delete) |
| `plan_payments` | Plan purchase orders: plan, billing cycle, currency, amount, Razorpay IDs, status, paid/expiry timestamps, invoice number | `userId` references `users` (cascade delete) |
| `usage_counters` | Monthly response usage per user and period (`YYYY-MM`) for plan limit enforcement | `ownerId` references `users` (cascade delete) |
| `razorpay_webhook_events` | Idempotency log for inbound Razorpay webhooks (unique event ID, status, payload, attempts, error, timestamps) | Standalone |
| `audit_logs` | Audit trail of successful Enterprise mutations (owner, actor, action, resource, metadata, IP hash, user agent) | `ownerId` and `actorId` reference `users` |
| `rate_limit_log` | Database-backed sliding-window rate limit records keyed by scope/key | Standalone |

---

## Future Improvements

- Move form uploads and avatars from local disk (`UPLOADS_DIR`) to S3-compatible object storage so production deployments do not depend on a persistent disk.
- Expand automated testing and add CI: only a small suite exists (`src/cors.test.ts`, `routes/profile/route.test.ts`, `utils/plan-billing.test.ts`); add end-to-end coverage for the builder, public form flow, and Razorpay webhooks.
- Add team workspaces and role-based collaboration (forms are currently single-owner; SSO is attached to individual accounts).
- Implement scheduled email jobs for the stored weekly-summary and product-update notification preferences (currently only new-response and confirmation emails are sent).
- Move rate limiting to Redis (or another shared low-latency store) and add metrics/tracing for horizontally scaled API instances.

---

## Contributing, License & Author

### Contributing

1. Fork the repository and create a feature branch (`git checkout -b feat/my-change`).
2. Install dependencies with `pnpm install`, configure `.env`, and apply migrations/seeds as described in [Getting Started](#getting-started).
3. Keep changes typed and scoped; run `pnpm lint`, `pnpm check-types`, and `pnpm build` before opening a pull request.
4. Describe the change, affected routes/pages, and verification steps in the pull request.

### License

Private project. All rights reserved.

### Author

**Uday Patil**

- GitHub: `https://github.com/<your-github-username>`
- LinkedIn: `https://www.linkedin.com/in/<your-linkedin-handle>`
