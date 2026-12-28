# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

FileSure take-home: a search page over 600 made-up Indian companies that finds the right one despite misspellings, old names and near-identical names. Due Monday 28 December 2026, 11:59 pm IST.

- `task.md`: the full brief, scoring, submission checklist, FileSure background, assumptions, data findings and visual style. Source of truth for requirements; read it before designing or building.
- `data/companies.csv`: the supplied dataset. Keep it unmodified.
- `scripts/export_chats.py`: copies every Claude Code chat for this project, teammates included, into `ai-chats/`. Rerun it before each commit. Private words to remove go in the git-ignored `.export-private`.
- `analysis/explore_data.py`: measures the data patterns listed in `task.md`. Run `python3 analysis/explore_data.py` (about 12 seconds, standard library only).

## Working rules

- One meaningful commit per phase, each only after the user approves it. Never commit without asking.
- Keep `task.md` and this file current: record a decision when the user makes it, and mark anything unconfirmed as unconfirmed.
- The repo is public, with one branch, `main`. Never write the applicant's personal careers.filesure.in link (`/a/...`) into it.
- AI chats are a graded deliverable in `ai-chats/`. They must be real exports: never write, summarise or reconstruct one.
- Do not write a script for the video; the brief disqualifies scripted videos.
- The user must be able to explain and change this code live in an interview, so prefer simple, explainable solutions.

## Data gotchas

- Key everything on `company_number`: names repeat across up to 5 companies.
- Only the full incorporation date (or the company number) separates every same-name company. State, status and even state + year leave ties.
- An old name can be another company's current name, so show why a result matched. Old names almost never resemble the current one.
- "India" and "Infra" are two letters apart: forgive only one mistake in words of 3 to 5 letters, and none in words of 1 or 2.
- The industry digits in company numbers are random here. Never show an industry from them.

## Status

Problem and assumptions agreed; decisions are logged in `task.md`. The design must hold for millions of companies. Decided: PostgreSQL on Neon (Singapore) with `fuzzystrmatch` (`pg_trgm` later, at scale), with candidate finding kept separate from ranking so a search engine can replace it later. Stack: Next.js + TypeScript on Vercel, plain SQL with `pg`. Team, phases and database operations are approved (see `task.md`). Phase 0 (setup) is done. The database, import and search are built, tested and loaded into Neon development; the API contract is approved (`docs/api-contract.md`). The frontend is built and independently reviewed. The production database is set up and the live site works, connected as `app_reader` (28 Dec 2026). Next: final chat exports, video, submission; then the million-row benchmark on a temporary local database, if time allows. Production database changes and every commit need the user's approval.

## Commands

- `npm run dev`, `npm run build`: the Next.js app. It needs `DATABASE_URL` in `.env.local` (see `.env.example`).
- `npm run local`: a throwaway PostgreSQL with the data, until Ctrl+C.
- `npm test`: all tests, on their own throwaway database. One file: `node --import tsx --test test/search.test.ts`.
- `npm run test:e2e`: builds the app and runs the browser tests in `test/e2e/` (once per computer first: `npx playwright install --only-shell chromium`).
- `npm run benchmark`: compares the search with the experimental model in `analysis/benchmark/` (about 20 seconds).
- `npm run typecheck`. `npm run migrate`, `npm run import` and `npm run check` use the development database unless told otherwise. Production needs a person to type `production`, or `--plan` with the exact changes the user approved.

## Architecture

`app/` (page and `/api/search`) -> `src/search/search.ts` (decides, ranks, explains) -> `rules.ts` (every text rule, shared with the import) and `candidates.ts` (the only file that knows the data is in PostgreSQL). `src/search/types.ts` is the answer the page is built against; `docs/api-contract.md` explains it.
