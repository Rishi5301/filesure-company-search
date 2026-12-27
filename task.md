# Task: Company search (FileSure take-home)

Source: https://careers.filesure.in/project and its "Send your work" tab, read on 27 Dec 2026. The page needs the applicant's personal email link. That link is a credential: never write it in this repo.

**Deadline: Monday 28 December 2026, 11:59 pm IST.** Expected effort: about 3 hours. **You can submit only once.**

## What to build

> People rarely type a company's name the way it's registered. Build a search page over our list of 600 made-up companies that finds the right one anyway.

- [ ] Find companies by name, old name or company number, even with a spelling mistake
- [ ] Show enough to tell two similar companies apart
- [ ] Filter by state and status
- [ ] Make it clear when nothing matches, and what to try next
- [ ] Put the page online on any free host (GitHub Pages, Vercel, Netlify, …)

"Design it as if it were going live on filesure.in tomorrow, for CAs, lawyers and business owners."

## About FileSure

From the brief and from filesure.in (homepage, About, FAQ, pricing and the empty search page), read on 27 Dec 2026. Live search results were not viewed (robots.txt disallows `/search?`), nor was a full company page (bot check).

**What it does:** turns Ministry of Corporate Affairs (MCA) filings into readable profiles of Indian companies, LLPs and directors: master data, directors, financials, charges, filings and the original documents. The About page says 4M+ companies and LLPs, 8.4M+ directors, updated daily. Mission: "Bridging the compliance information gap for Indian companies". Stated values: accuracy (every figure shows its source), simplicity (plain answers), reliability.

**How it earns:** basic profiles are free; users pay per company. Documents ₹499, analysed report ₹999, director contacts from ₹499, new-company leads from ₹10 (before GST and MCA fees). There is also a paid API.

**Who uses it:**

- CAs, compliance professionals and company owners: checking filings and compliance status
- Lenders, investors and anyone vetting a customer, supplier or partner
- Sales teams, banks and insurers: finding companies to approach and whom to contact
- Lawyers: named in the brief, not seen on the pages read

**Why search matters:** it is the way into every paid product, so opening the wrong company means paying for, or relying on, the wrong records.

**Their own search page (`/search`):**

- Heading "Know every company before you do business", then one large search box with a Companies/Directors switch
- Placeholder: "Company name, CIN, LLPIN, FCRN, company PAN or GSTIN"
- An exact identifier "goes straight to its page"
- Example companies to try, shown as chips under the box
- They call the company number a **CIN**

## The problem as we understand it

1. **Finding it:** people type "Vasundhara", but the register says "Vasundhra".
2. **Choosing the right one:** a perfect search can still return several correct-looking answers.
   - Five companies are called `Manthan Logistics Private Limited`. Two are Active in Telangana, so only year, company number, capital or old name separates them.
   - `Harbourly Electricals Private Limited` is a current company in Rajasthan and also the old name of one of those Manthan companies (`U16488TG1997PTC100685`).

The page's job: **"Help me be sure this is the company I mean."**

## Assumptions (proposed 27 Dec 2026)

The user confirmed 2 and 4 on 27 Dec 2026 and raised no objection to the rest, which stand as working assumptions.

Users:

1. They usually have one company in mind; they are not browsing.
2. Many are on a phone, and many paste a name or company number. (Confirmed by the user; no usage data behind it.)

Search:

3. "Pvt Ltd"/"Private Limited", brackets, capitals and punctuation don't affect whether a company is found, but can help rank near-twins.
4. Exact matches first, then close spellings. Current names rank above old names, and old-name matches are labelled. (Confirmed by the user.)
5. When several companies fit equally well, show them all instead of guessing.
6. Inactive companies stay visible with a clear status.
7. Nonsense returns "no match", not weak guesses. If only the filters hide a match, say so.
8. Partial or slightly wrong company numbers work.

Scope:

9. The 600 rows are fixed: no login, backend or live MCA data.
10. It should feel like part of FileSure, but say the data is made up.
11. No directors, PAN or GSTIN search: the data doesn't have them.

## Decisions

- **27 Dec 2026, detail view:** choosing a result opens a separate detail view. The user chose this over the AI's recommendation of showing everything on the result. Results must still show enough to tell similar companies apart, because the brief requires it.

- **27 Dec 2026, scale:** the user wants a production-grade design that would hold for millions of companies, not just 600.

- **27 Dec 2026, database (decided by the user):** PostgreSQL for now, because the dataset is small. The architecture must allow moving search to Elasticsearch or Typesense later. Options are to be judged on merit, not on what the user already knows. The user has a VPS/AWS EC2 available for self-hosting.

- **27 Dec 2026, database hosting (decided by the user):** Neon, Singapore region. Goal: production-grade, without unnecessary infrastructure or recurring cost.

- **27 Dec 2026, stack (decided by the user):** one Next.js + TypeScript app (page and API together) on Vercel, functions in Singapore next to Neon. Plain SQL through the `pg` driver, without Prisma. GitHub Actions runs type checks and search tests against a real PostgreSQL. The user also requires: correct database connections for serverless, migrations, repeatable data imports, and separate development and production environments.

- **27 Dec 2026, design (decided by the user):** design the whole experience in Figma first: user journeys, wireframes, design directions and interactions, before the UI is final.

- **27 Dec 2026, team (decided by the user):** use Claude Code Agent Teams, coordinated by the lead session. The user wants to work directly with the design agent during the Figma phase and with the search engineer on ranking and retrieval. 

- **27 Dec 2026, team and phases (approved by the user):** lead plus three teammates, at most two active at once: `designer` (Figma, then builds the UI), `search-engineer` (database, import, search, API, search tests), `reviewer` (fresh eyes at the end, does not edit). Phases: setup -> Figma design and search rules in parallel -> spec approved -> build -> review -> video and submission. Only the lead edits `task.md` and `CLAUDE.md`. Added by the user:
  - Before designing, the designer researches FileSure's website and a few relevant competitors with Playwright. The findings are discussed with the user before a design direction is chosen.
  - The search engineer later evaluates the ranking against simpler baselines on the actual dataset, with numbers. The method is to be discussed separately.
  - One meaningful commit per phase, each only after the user approves it.

**Database operations (approved by the user, 27 Dec 2026):**

- Connections: a small `pg` pool per Vercel function instance, reused between requests, using Neon's pooled address and a read-only role. No session `SET` commands, because Neon's pooler does not support them.
- Migrations: numbered SQL files run with `node-pg-migrate` over the direct (unpooled) address, development first.
- Import: one command that validates every row, then loads in a single transaction keyed on `company_number` and rebuilds the word table. Safe to rerun; a failure leaves the old data in place.
- Environments: Neon branch `production` for the live site, `development` for local work and Vercel previews, and a temporary PostgreSQL for automated tests.

**Known constraints (checked 27 Dec 2026):** the Figma account is on the Starter plan; Figma's docs list about 20 read calls a month through the MCP server there, with file-writing tools exempt. The user says they have the Education plan, but the connected account still reports Starter. The project's Figma file can be read and edited (tested). Agent Teams is experimental, teammates do not see the lead's conversation, and closing the lead session stops them.

**Architecture:** page -> search API -> understand the query -> find candidates -> rank and explain.

- Only "find candidates" knows about PostgreSQL. It takes the cleaned query and filters, and returns up to about 100 possible companies.
- Cleaning the query, ranking and "why this matched" are our own code outside the database, so they survive a change of search engine (ranking needs retuning).
- PostgreSQL stays the source of truth even if a search engine is added; that step also needs a sync job.
- Build one PostgreSQL version only. No Elasticsearch or Typesense code until it is needed.

**PostgreSQL features used:** `pg_trgm` finds likely words, `fuzzystrmatch` (edit distance) confirms them, and B-tree indexes handle exact company numbers and word lookups. Both extensions ship with PostgreSQL. Full-text search is not used: it finds nothing for misspelt names and scores near-twins equally.

**Search order:** exact company number -> match words against a table of distinct words -> look up companies, starting from the rarest word -> compare whole names if nothing is found.

**Next step if traffic outgrows it (AI recommendation):** self-hosted Typesense, based on the test below.

Same data, queries and scoring for all three, each running alone on one laptop (PostgreSQL 19, Typesense 30.2, Elasticsearch 9.2.3 with a 1 GB heap):

| Test | PostgreSQL | Typesense | Elasticsearch |
|---|---|---|---|
| Real data: likely spellings, right name first (78) | 78 | 69 | 69 |
| Real data: one random typo (260) | 260 | 260 | 260 |
| Real data: two random typos (260) | 241 | 245 | 258 |
| Real data: old names found (90) | 90 | 90 | 90 |
| Real data: split words (20) | 20 | 20 | 20 |
| Real data: unrelated words return nothing (23) | 23 | 21 | 23 |
| 1M generated companies, one typo: typical / slowest 5% | 7 / 18 ms | 2 / 4 ms | 21 / 28 ms |
| 1M, two typos: typical / slowest 5% | 8 / 179 ms | 2 / 5 ms | 21 / 29 ms |
| 1M, 16 searches at once | 538 per second | 2,848 per second | 296 per second |
| Memory used at 1M | not measured | 0.35 GB | 1.6 GB |

Limits: generated names; each system had one reasonable setup, not expert tuning. The 9 spellings Typesense and Elasticsearch missed are `orchid`, `lotus` and `zefirus`; the first two are word beginnings and should be fixable with configuration.

PostgreSQL lesson: joining from a common word ("media") took 110 ms; starting from the rare word took 0.4 ms.

## How it is assessed

| Area | Points |
|---|---|
| AI steering | 35 |
| System architecture | 20 |
| Functionality | 20 |
| Presentation | 15 |
| Design | 10 |

Automated checks and AI assess submissions and rank qualified projects for interview slots.

They judge the page on:

- How clear and pleasant it is to use, the first time, with no instructions
- Layout, typography, spacing and colour
- How it looks and works on a phone as well as on a laptop
- What it shows when the input is empty, wrong, or very long

What they look at overall:

- **Does it work?** "We'll search for misspelt names, old names and near-twins."
- **Is it well designed?** Would a first-time visitor understand it and enjoy it?
- **How do you prompt?** Clear asks, good context, steering the AI when it goes wrong, not just accepting its first answer.
- **Do you understand what you built?** Can you explain it simply?

## What to send

All four are required, and every link must open for anyone without signing in. Links are tested when Send is pressed. **Without the AI chats and the video, the project is not reviewed.**

- [ ] **Live page**: an `https://` link, not a file and not localhost
- [ ] **GitHub repository**: public, with all code pushed
- [ ] **AI chats**: every conversation with AI for this task, full and unedited
  - Saved as Markdown (`.md`) in a folder named `ai-chats` in the repository. Not PDF or screenshots.
  - For Claude Code, Cursor or another editor: export the chat history into that same folder.
  - For Claude.ai or ChatGPT: also paste share links in the form (one per line, up to 10), and save the `.md` with a chat-export browser extension.
  - Never ask the AI to write out the chat: "that is a rewrite, not the chat".
  - Open each file and check it shows your own messages in full.
- [ ] **Video**: YouTube (unlisted), Loom or Google Drive, viewable by anyone with the link. About 5 minutes, 10 at most, showing screen, face and voice.

The form also has an optional note ("Anything we should know?", 600 characters) and two required confirmations: the video is in your own words and not read from a script; and it shows screen, face and voice, with every link opening without sign-in.

The form marks the chat links field as required and shows only Claude.ai/ChatGPT share links as examples. It does not say what to paste if all the work was done in Claude Code.

## The video

"Show us what you built", as in a live interview. Cover:

- **What you built**: use the page the way a customer would
- **How the parts connect**: trace one example from input to result; what could go wrong and how you would check it. No need to explain individual lines of code.
- **Decisions**: what you chose and why, and what you decided against
- **Steering the AI**: what you asked for, and where you had to change its direction
- **What the AI got wrong**: a real example
- **How you fixed it**: how you noticed and what you did

Do not read from a script or ask AI to write one; reading from a script disqualifies the project. A few points on paper are fine.

## Next round, if shortlisted

A 30-minute video call: share your screen and change something in your own page live, with any AI tools, while talking it through. The code should be easy to change and explain.

## The data

`data/companies.csv` is an unmodified copy of https://careers.filesure.in/public/data/companies.csv (600 rows, plain ASCII).

Columns: `company_number`, `name`, `old_name`, `state`, `incorporated` (YYYY-MM-DD), `status`, `paid_up_capital_inr`

Measured by `analysis/explore_data.py`:

- **Names are not unique.** There are 424 distinct names; 132 of them are shared by 2 to 5 companies (308 rows). `company_number` is the only unique key.
- **Telling same-name companies apart (132 groups):** state alone separates 106, state + status 125, year alone 126, state + year 131. The full incorporation date separates all 132, so show the full date, not just the year. The tie: two `Everline Agro Private Limited`, both Gujarat, both 1987 (`U55060GJ1987PTC151649` Strike Off, `U97818GJ1987PTC174665` Under Liquidation).
- **Near-twins:** ignoring "India", "(India)", "Private" and "Limited", there are only 260 base names, and 132 of them appear in more than one form, e.g. `Bluepeak Infra India Limited`, `Bluepeak Infra India Private Limited` and `Bluepeak Infra Private Limited`.
- **Old names:** 90 rows have one, and only 1 shares its brand word with the current name, so an unexplained old-name match looks like a mistake. 30 are exactly another company's current name; 77 match one ignoring legal endings and "India". 4 old names belong to two companies each.
- **Suffixes vary:** old names mix `Pvt Ltd`, `Private Limited` and `Limited`; current names use `Private Limited` or `Limited`.
- **Small vocabulary:** names combine 25 first words (Chandika, Kaveriya, Vasundhra…) with 12 trades (Chemicals, Steels, Agro…), so one word matches many companies: 15 to 31 for a brand, 37 to 65 for a trade, at most 7 for both. 40 of the 300 brand + trade combinations do not exist.
- **Spelling:** the words are far apart. After two random typos the nearest word is still the intended one 99.8% of the time. Exception: `Infra` and `India` differ by only two letters. Forgiving 1 mistake in words of up to 5 letters and 2 in longer ones found 27 of 30 likely spellings and matched none of 23 unrelated words (both lists were made up by the AI). The misses were `orchid`, `lotus` (word beginnings) and `zefirus`.
- **Split words:** brands are written as one word (`Bluepeak`, `Lotusfield`), so "blue peak" fails unless spaces are ignored.
- **Company number:** 21 characters, always `U` + 5 digits + state code + year + `PTC`/`PLC` + 6 digits. State code, year and type agree with the other columns in every row, and the last 6 digits are unique. Any two numbers differ in at least 6 characters, so correcting one or two typos is safe. The industry digits are random (38 Software companies have 31 different industry codes), so never show an industry from them.
- **States (10):** Delhi, Gujarat, Karnataka, Kerala, Maharashtra, Rajasthan, Tamil Nadu, Telangana, Uttar Pradesh, West Bengal
- **Status (4):** Active 339, Amalgamated 91, Strike Off 85, Under Liquidation 85
- **Filters:** all 40 state + status combinations have companies (smallest: 4), so an empty page always comes from the search text combined with a filter. In 144 of the 177 near-twin families, at least one company is not Active.
- **Ranges:** incorporated 1985-01-05 to 2024-12-17; paid-up capital ₹2 lakh to ₹4.99 crore

## FileSure's visual style, for reference

From https://careers.filesure.in/public/ds/tokens.css and the live site:

- **Type:** Geist
- **Colours:** lavender `#a860b9` (hover `#864d94`), rust `#a75707`, text `#192839`, borders `#e5e7eb`. Status colours are used only in badges and messages.
- **Look:** white background, large centred navy heading with one phrase in lavender, one rounded search card with a solid lavender Search button, pill-shaped example chips, near-black footer
- **Formats:** dates as `6 Oct 2026`; money in Indian units (`₹75L`, `₹13,532.54 Cr`)
