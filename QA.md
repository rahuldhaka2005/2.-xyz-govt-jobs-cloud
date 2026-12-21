# QA record

Prepared on 2026-12-12 (IST). No production listing writes, migrations, deployments or social posts were performed during preparation.

## Automated tests

```text
npm test
8 tests passed
npm --prefix bot test
6 tests passed
```

Coverage includes IST date rules, title cleanup, eligibility relaxation, row/payload preservation, notice parsing, duplicate-safe merge, conflict review, quality gates, bilingual rewriting, source URL normalisation, sitemap generation, SEO escaping and JobPosting schema.

## Browser checks

- Desktop 1440px and mobile 375px screenshots were reviewed.
- Live public GET sync loaded 589 records with 503 active jobs and 36,023 listed vacancies.
- The final mocked workflow runs completed 89 checks at 1440px and 88 checks at 375px with no console errors, no horizontal overflow and no invalid DOM links.
- Public flows checked: navigation, qualification menu, theme, state rail, command search, hero search, eligibility profile/filter, sorting, pagination, comparison, saved pipeline, detail countdown, ICS download, expired fallback, calculators, photo/signature resizing, forms and legacy hash routes.
- Admin flows checked with mocked writes: sign-in, all seven editors, paste extraction, logo upload, CRUD, subscriber CSV/delete, message read/delete, settings export, source toggle, expired cleanup, poster download, social save/disconnect data handling and instant blast queueing.
- A mock social token was not written to public settings or browser storage.

## SQL checks

The three migrations were exercised offline with PGlite and mocked Vault/pg_net behaviour:

- RLS denied anonymous access to private tables and allowed validated public form inserts.
- Admin detection worked for the allowlisted confirmed user.
- Expired cleanup removed only the valid expired job, not results, undated jobs or invalid dates.
- Social enqueue, claim locking, daily bulletin reservation and duplicate suppression behaved as designed.

## Server checks

- `node --check` passed for browser, bot, build and Netlify function code.
- The production build generated `dist/` and a current public catalog/sitemap.
- The server poster rendered a valid 1080×1080 JPEG.
- Dynamic sitemap and notice functions returned valid output in local invocation tests.
- A one-source, one-item CMD preview completed without writes and correctly held an incomplete Employment News item for review.

## Known operational limits

- Source sites can change, rate-limit or present access challenges. The collector stops rather than bypassing those controls.
- Social platforms require account/app approval and may reject media or credentials.
- The checked-in catalog is only a cold-start fallback; Supabase remains the source of truth.
