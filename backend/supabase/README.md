# AURORA Supabase Backend & Edge Functions Guide

## 1. Prerequisites
- [Supabase CLI](https://supabase.com/docs/guides/cli) (`npm install -g supabase` or `npx supabase`)
- Docker Desktop (for local `supabase start` / `supabase functions serve`)
- A Resend account with a verified sender domain and webhook endpoint (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_WEBHOOK_SECRET`)

## 2. Local Development

From `backend/`:

```powershell
# 1. Start local Supabase stack (PostgreSQL, GoTrue Auth, Kong, Studio)
npx supabase start

# 2. Apply migrations 001..011 and load seed.sql
npx supabase db reset

# 3. Create backend/supabase/.env.local from .env.example and fill in your secrets
Copy-Item supabase\.env.example supabase\.env.local

# 4. Serve Edge Functions locally
npx supabase functions serve --env-file supabase\.env.local
```

## 3. Production Secrets & Deployment

Never expose `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, or `RESEND_WEBHOOK_SECRET` to the frontend.
`ALLOWED_ORIGIN` **must** be set explicitly to your production frontend origin(s) (never `*`).

```powershell
# Link to your hosted Supabase project
npx supabase link --project-ref <YOUR_PROJECT_REF>

# Push database migrations (001..011)
npx supabase db push

# Set Edge Function secrets
npx supabase secrets set ENVIRONMENT="production"
npx supabase secrets set ALLOWED_ORIGIN="https://your-frontend-domain.com"
npx supabase secrets set RESEND_API_KEY="re_your_live_key"
npx supabase secrets set RESEND_FROM_EMAIL="AURORA Threat Intel <reports@yourdomain.com>"
npx supabase secrets set RESEND_WEBHOOK_SECRET="whsec_your_webhook_secret"

# Deploy all Edge Functions
npx supabase functions deploy manage-users
npx supabase functions deploy send-organisation-report
npx supabase functions deploy resend-webhook --no-verify-jwt
```

Configure the Resend Webhook URL to point to:
`https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/resend-webhook`
Subscribe to events: `email.sent`, `email.delivered`, `email.delivery_delayed`, `email.bounced`, `email.failed`, `email.complained`.

## 4. Automated Unit & Security Tests

Run the Edge Function security & lifecycle test suite (using Node 24 + `esbuild` from `frontend/`):

```powershell
node backend\supabase\tests\run-edge-function-tests.mjs
```

Run the PostgreSQL RLS & constraint verification script against your local or linked DB:

```powershell
psql "$DATABASE_URL" -f backend/supabase/tests/rls_security_checks.sql
```
