# Deployment guide

## 1. Prepare Supabase

Use the Supabase project already referenced by `js/config.js`. Back up the current policies and data before running SQL.

Run these files in order:

1. `supabase-rls-hardening.sql`
2. `supabase-auto-cleanup.sql`
3. `supabase-social-cron.sql` — only after Netlify is deployed and the worker secret is ready.

The first migration preserves existing listings, subscribers, messages and settings. It creates the admin allowlist, bot source/run tables, form rate-limit buckets and public read policies.

Create or confirm one administrator:

- Sign up with email/password in Supabase Auth.
- Confirm the email address.
- Insert the user ID into `public.xyz_admins`, or keep the email in the legacy `public.site_admins` table.

The admin panel uses Supabase email/password authentication and verifies `public.xyz_is_admin()`.

## 2. Deploy to Netlify

Import this folder into a fresh Netlify project. The repository includes:

- `netlify.toml` — build command `npm run build`, publish directory `dist`, functions in `netlify/functions`.
- `_headers` — CSP, HSTS, frame denial and no-sniff policies.
- `_redirects` — SPA routes, legacy admin redirect and private-path blocks.

Node 22 is configured in `netlify.toml`. The build reads current public listings for the cold-start catalog and sitemap. If the build cannot reach Supabase, it uses the checked-in public snapshot and logs that fallback.

## 3. Required Netlify environment variables

Set these in Netlify → Site configuration → Environment variables:

| Variable | Purpose |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only database and queue access. Never expose it in browser code. |
| `SOCIAL_ENCRYPTION_KEY` | At least 32 characters; encrypts social credentials at rest. |
| `XYZ_WORKER_TOKEN` | At least 32 characters; protects the background worker. |
| `XYZ_SITE_URL` | Public HTTPS origin, for example `https://jobs.example.com`. |

Optional:

| Variable | Purpose |
|---|---|
| `META_GRAPH_VERSION` | Meta Graph API version; defaults to `v24.0`. |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to a Google service-account JSON file for the optional CMD indexing ping. |
| `XYZ_INDEX_LIMIT` | Indexing notifications per CMD run, 1–200. |

After setting `XYZ_SITE_URL`, redeploy so functions and the build use the production origin.

## 4. Social queue scheduler

In Supabase Vault, create:

- `xyz_worker_url` = `https://YOUR-SITE/.netlify/functions/social-background`
- `xyz_worker_token` = the same value as Netlify `XYZ_WORKER_TOKEN`

Then run `supabase-social-cron.sql`. It schedules the worker every 15 minutes. The queue:

- scores notices from 1–100;
- deduplicates by platform and listing;
- reserves one daily bulletin slot;
- enforces Telegram 80–120, X 35–45, Facebook 20–25 and Instagram 12–18 daily caps;
- marks uncertain provider acknowledgements for manual review instead of blindly resending.

Connect each platform in Admin → Social manager. WhatsApp remains a safe manual share/download flow because there is no equivalent public channel-posting API in this package.

## 5. Expired-job cleanup

`supabase-auto-cleanup.sql` creates `public.xyz_cleanup_expired()`. The admin panel and CMD bot can call it after confirmation. The optional final block schedules nightly deletion at 18:35 UTC (00:05 IST). Remove that block before running the file if you only want manual cleanup.

The public site hides expired `type='job'` notices after the IST deadline date. Results, admit cards, answer keys and syllabuses remain available.

## 6. CMD collector

See `bot/README.md`. The safe default is preview:

```bat
cd bot
run-bot.bat
```

Choose option 1 for a public preview. Publishing requires an interactive admin sign-in or `XYZ_ADMIN_EMAIL` / `XYZ_ADMIN_PASSWORD`, plus sources enabled in Admin → Scraper & logs.

## 7. Verification after deployment

- Open `/`, `/jobs`, `/detail/<id>`, `/admin.html`, `/sitemap.xml` and `/robots.txt`.
- Confirm the live IST clock, search, eligibility filter and detail countdown.
- Sign in to admin and verify the dashboard counts.
- Check Netlify function logs for `social`, `social-background`, `poster`, `notice` and `sitemap`.
- Do not publish the `bot/`, `scripts/`, `tests/`, SQL files or environment files; `_redirects` blocks them on Netlify.
