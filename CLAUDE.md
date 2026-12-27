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
- The repo will be public. Never write the applicant's personal careers.filesure.in link (`/a/...`) into it.
- AI chats are a graded deliverable in `ai-chats/`. They must be real exports: never write, summarise or reconstruct one.
- Do not write a script for the video; the brief disqualifies scripted videos.
- The user must be able to explain and change this code live in an interview, so prefer simple, explainable solutions.

## Data gotchas

- Key everything on `company_number`: names repeat across up to 5 companies.
- Only the full incorporation date (or the company number) separates every same-name company. State, status and even state + year leave ties.
- An old name can be another company's current name, so show why a result matched. Old names almost never resemble the current one.
- "India" and "Infra" are two letters apart: forgive only one mistake in words of 5 letters or fewer.
- The industry digits in company numbers are random here. Never show an industry from them.

## Status

Problem and assumptions agreed; decisions are logged in `task.md`. The user asked for no application code yet. The design must hold for millions of companies. Decided: PostgreSQL on Neon (Singapore) with `pg_trgm` and `fuzzystrmatch`, with candidate finding kept separate from ranking so a search engine can replace it later. Stack: Next.js + TypeScript on Vercel, plain SQL with `pg`. Team, phases and database operations are approved (see `task.md`). Phase 0 (setup) is done. Now in Phase 1: the designer researches FileSure and competitors, and the user discusses the findings before any design; the search engineer agrees ranking rules in parallel.

No code yet, so there are no commands. Replace this section with the build/lint/test commands (including how to run a single test) and the architecture once they exist.
