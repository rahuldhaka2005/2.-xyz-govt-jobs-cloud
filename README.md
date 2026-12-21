# XYZ GOVT JOBS PORTAL

A responsive, ad-free recruitment and career-intelligence portal for Indian government jobs, results, admit cards, answer keys, syllabuses, admissions and exam news. It is designed for a fresh Netlify deployment and keeps the original Supabase data model.

## Included

- Public portal with live IST clock, eligibility profile, job comparison, saved-job pipeline, student calculators and a client-side photo/signature resizer.
- Admin command centre at `/admin.html` with all seven notice editors, subscriber/message tools, settings, source controls and social setup.
- Netlify Functions for dynamic notice SEO, sitemap generation, signed 1080×1080 posters and the background social queue.
- Optional CMD collector in `bot/` for permitted public sources. It defaults to preview mode and never writes without `--publish`.
- Three Supabase SQL migrations for RLS hardening, expired-job cleanup and the 15-minute social queue.

## Local checks

```bash
npm test
npm --prefix bot test
npm run build
npm run preview
```

Open `http://localhost:4173`. The preview server is for the public static site; Netlify Functions require `netlify dev` or a deployed Netlify site.

## Deployment

See `DEPLOY.md` for the complete Netlify and Supabase setup. In short:

1. Run `supabase-rls-hardening.sql`, then `supabase-auto-cleanup.sql` in the Supabase SQL editor.
2. Deploy this folder to Netlify with the included `netlify.toml`.
3. Set the server-only environment variables listed in `DEPLOY.md`.
4. Run `supabase-social-cron.sql` only after the Netlify worker URL and token are configured.
5. Sign in at `/admin.html` with a confirmed administrator account.

The public Supabase URL and publishable key are already integrated in `js/config.js`. Do not put service-role keys, social tokens or worker secrets in browser files.

## Data model

`listings` keeps the original columns:

```text
id, type, cat, state, title, org, updated, data
```

The full notice payload remains in `data`. Supported types are `job`, `result`, `admit`, `answer`, `syllabus`, `admission` and `news`.

## Important limits

- No production migration, social post or listing write was performed while preparing this package.
- The collector respects robots rules and stops on access challenges. It does not bypass Cloudflare, CAPTCHA or source rate limits.
- Daily source volume depends on source availability and admin-enabled sources; no fixed 600–700/day guarantee is possible.
- Social delivery requires each platform's own app/account approval and credentials.
