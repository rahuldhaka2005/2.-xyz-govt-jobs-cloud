# CMD collector

This collector reads permitted public notice pages and prepares structured listings for XYZ GOVT JOBS PORTAL. It is intentionally conservative: preview is the default, robots rules are checked, access challenges stop the run, and incomplete or conflicting notices are held for review.

## Requirements

- Windows 10/11
- Node.js 22 LTS or newer
- Google Chrome, or Playwright Chromium installed by the batch file
- A confirmed Supabase administrator account for publishing

The Supabase URL and publishable key are already integrated through `../js/config.js`.

## Run

Double-click `run-bot.bat`, or use PowerShell/CMD:

```bat
cd bot
node bot.js
```

Preview options:

```bat
node bot.js --remote
node bot.js --http-only --limit=100 --tabs=4
node bot.js --only=freejobalert,indgovtjobs --limit=50
node bot.js --show
```

Publishing:

```bat
node bot.js --publish
```

The command asks for the administrator email and password interactively. For scheduled use, set `XYZ_ADMIN_EMAIL` and `XYZ_ADMIN_PASSWORD` in the local environment. Never commit those values.

Expired-job cleanup:

```bat
node bot.js --cleanup
```

Set `XYZ_AUTO_CLEANUP=yes` only if you want `--publish` to run cleanup automatically.

## What it does

- Uses RSS and sitemaps first, then permitted HTML indexes.
- Uses four or five browser tabs with pacing and jitter.
- Keeps `visited_cache.json` so the same URL is not inspected repeatedly within 24 hours.
- Classifies notices into `job`, `result`, `admit`, `answer`, `syllabus`, `admission` and `news`.
- Merges by advertisement number, source URL, notice PDF and normalised title.
- Holds conflicting deadlines, vacancies or boards for review.
- Generates deterministic English/Hindi summaries from structured facts; no external AI API is used.
- Writes run statistics to `xyz_bot_runs` after a publish run.

## Optional Google indexing ping

Set `XYZ_SITE_URL` and `GOOGLE_APPLICATION_CREDENTIALS`, then add `--index` to a publish run. The service account needs Indexing API access for the property. The ping is limited to valid job pages and defaults to 25 notifications per run.

## Safety notes

- Do not run multiple collectors against the same Chrome profile.
- Do not bypass CAPTCHA, Cloudflare challenges or robots restrictions.
- Review `runtime/last-run.json` after each run.
- Source availability varies; 600–700 inspections per day is a target, not a guarantee.
