# TA Feedback Portal

A full-stack anonymous feedback portal for TAs in Sections C, D, and E. It includes student ratings and comments, section-scoped TA access, private dashboards, and per-response breakdowns.

## Local setup

- Requires Node.js 22.13 or newer.
- Install dependencies with `npm ci`.
- Configure a local D1 database binding named `DB` and apply migrations in `drizzle/`.
- Set `TA_ACCESS_CODE_C`, `TA_ACCESS_CODE_D`, `TA_ACCESS_CODE_E`, and `SESSION_SECRET` as runtime secrets. No secret values are included here.
- Run `npm run dev` or `npm run build`.

The public summary includes ratings of 3–10. TA dashboards retain the full rating data. This repository contains no student responses, comments, names, roll numbers, database exports, credentials, or live Site ID.
