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
4. Exact matches first, then close spellings. Current names rank above old names when both match equally closely, and old-name matches are labelled. An exact old name ranks above a current name that is only similar. (Confirmed by the user, narrowed by them on 27 Dec 2026.) Example: `Rangoliya Steels Private Limited` shows the three companies formerly called exactly that, then Rangoliya Steels India Private Limited.
5. When several companies fit equally well, show them all instead of guessing.
6. Inactive companies stay visible with a clear status.
7. Nonsense returns "no match", not weak guesses. If only the filters hide a match, say so.
8. Partial or slightly wrong company numbers work.

Scope:

9. The 600 rows are fixed: no login or live MCA data. (It first also said "no backend"; the user later chose a real backend and database.)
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
  - Keep in focus people who know only the brand or part of the registered name, and how they tell similarly named companies apart. Search experiences outside this field may be used for inspiration.

**Ranking rules (decided by the user with the search engineer, 27 Dec 2026):**

1. An exact old name ranks above a current name that is only similar. If both are exact, the current name comes first and old-name matches are clearly labelled.
2. When only some of the typed words match, say there is no exact match and offer alternative searches built from the recognised words, so nobody reaches a dead end.
3. When textual relevance is genuinely equal: Active first, then most recently incorporated, then company number, ascending, as the fixed final tie-breaker.
4. "India" is a meaningful word in a name, with a small penalty when the user leaves it out. This only changes the order: every matching company is still found. Accepted cost: for 19 of the 260 base names a closed company moves above an active one.
5. Sound-alike spellings use one strict general rule: common variations count as the same (ee/i, oo/u, w/v, ph/f, dh/d, double letters), then one more mistake is allowed. Sound matches rank below ordinary typos. It replaced a narrower "ph" = "f" rule that was fitted to our own test. Evidence is in `analysis/benchmark/`.
6. Similar names appear as one group (all 7 Manthan Logistics), saying how many share the exact registered name (5). The facts that tell them apart are visible without extra clicks. For brand-only searches, groups are ordered by number of matching companies, suggested words follow the same order, and each count equals what the user sees after clicking.
7. Close company numbers: say "No exact match found for this company number", show possible matches separately with the differences highlighted, and never open a company automatically. Never say that no company has the number, because we only know our own dataset.

8. A year or state typed with a name is a ranking hint: matching companies come first, the page says why, and the rest stay visible. Filters the user selects always take precedence. (The user chose this over ignoring the extra fact: people should not have to scan for something they already told us. Name + year picks out 495 of the 517 companies that share a base name.) An old-name match may come above current names when the typed year or state fits only that company, for example `harbourly electricals kerala`.
9. Wording for part of a company number: "Company numbers containing 'TG1997'", and "Type at least 5 characters of the company number".

**Benchmark (requested by the user):** keep the experiment scripts in `analysis/benchmark/`, with fixed random seeds, independent test searches and suitable metrics. The current results are the baseline, to be compared later with the PostgreSQL version. All ranking rules above are now settled.

**Design direction (decided by the user with the designer, 27 Dec 2026):**

- Laptop: a comparison list with the facts in columns. Phone: stacked rows with the same facts. Suggested next words are optional, never a required step.
- Most prominent facts: incorporation date, state and company number, which is the unique identifier.
- The complete registered name is visible on every result, even inside a group. Differences between similar companies stand out without visual noise.
- Do not say "Best match". Say why a result comes first, for example "Matches your search year".
- A typed year or state decides what comes first even if that company is closed (Amalgamated in the 2012 example).
- The layout must adapt to one result and to several groups.
- Order of work: low-fidelity wireframes of four screens (empty search, results, no match, company page) on laptop and phone with real records, then the user's review, then colour and polish.

**Current holds (from the user):** production database changes and every commit need the user's approval. The user enters credentials.

**Database operations (approved by the user, 27 Dec 2026):**

- Connections: a small `pg` pool per Vercel function instance, reused between requests, using Neon's pooled address and a read-only role. No session `SET` commands, because Neon's pooler does not support them.
- Migrations: numbered SQL files run with `node-pg-migrate` over the direct (unpooled) address, development first.
- Import: one command that validates every row, then loads in a single transaction keyed on `company_number` and rebuilds the word table. Safe to rerun; a failure leaves the old data in place.
- Environments: Neon branch `production` for the live site, `development` for local work and Vercel previews, and a temporary PostgreSQL for automated tests.

**First wireframe review (decided by the user, 27 Dec 2026):**

- Keep the overall comparison structure on laptop and phone.
- Manthan Logistics results: stop repeating the company count and the year explanation, but keep that five companies share the exact registered name.
- Phone: less space above the first company name, without hurting readability or touch targets.
- Make it clearer that each result opens a details page.
- An old name shown only as background must look different from an old name that caused the match.
- Disclaimer: something like "Demo dataset · 600 companies", with a clear statement elsewhere that the companies are fictional.
- Add the missing low-fidelity states: approximate company numbers, old-name searches, conflicting state or year, applied filters, loading, errors, input validation.
- Everything stays in Figma. The user reviews the updated wireframes before high fidelity or any frontend code.
- Figma refuses our calls (Starter plan). The full screen text is in `docs/wireframes-v2.md`; the other Figma connector the user tried has reached its limit too. See the second review below.

**Second wireframe review (decided by the user, 27 Dec 2026):**

- Approved: an exact company number shows one result without opening it, one choice per filter, all 28 `kaveriya` and all 52 `kerala` companies on phones without pagination, and symbols alone act like an empty search. Wording not marked Decided was not mentioned and stays open.
- Long lists on phones: filters stay within reach without scrolling back to the top, through a compact sticky control.
- Historical searches count both kinds, for example "4 current-name matches · 3 previous-name matches".
- Say explicitly when a company number matches exactly, show several equally close numbers as equals, and confirm when a number is copied.
- Temporary HTML/CSS wireframes, outside this repository and separate from production code. Existing Figma work stays intact. First batch: similar names, historical matches, grouped results and company details, on desktop and phone. The user reviews these before other variations are drawn.

**Third review (decided by the user, 28 Dec 2026):**

- Filter choices with no results stay visible but disabled, with their count shown. A filter that is already selected can always be cleared. States and statuses are alphabetical.
- The page says "previous name", never "old name".
- Equally close company numbers use clearly labelled fictional examples, in wireframes and test fixtures only, never in the application dataset.
- The copy confirmation is accessible to screen readers and does not move the content around it.
- Layouts of the first four screens are still under review. High fidelity and production frontend stay on hold; the remaining low-fidelity states may be drawn.
- A typed beginning of a word (`ma` for Manthan) is a prefix match, not a spelling correction.
- A bounded, read-only performance test on the Neon development database is allowed. Credential checks cover only project files, Git history and the exported chats, and report type and location, never values.
- When the commit is approved, push straight to `main`.

**Layouts approved, frontend started (decided by the user, 28 Dec 2026):**

- The layout direction of the four core screens is approved. Final visual design and frontend are built together in code, without waiting for Figma. The wireframes stay outside this repository as a reference.
- One branch, `main`, and no preview branch. The placeholder page is fine for now. Commits after the database and search phase need approval again.
- Fix the layout between phone and laptop: at 768 px the columns do not fit. Check the longest names, full company numbers and "Under Liquidation" on narrow phones, and never cut information.
- Wording: "No exact match found for this company number" when there are close candidates; "No match found for this company number" when there are none; "1 matching company is hidden by your filters" instead of "0 of 1 company"; mention the full dataset when explaining identical names while a filter is on.
- Visual direction: comparison structure, Geist, FileSure's verified visual identity; polished, with subtle feedback, accessible status colours and clear hierarchy. Creative freedom within that.
- Test with Playwright at 320, 390, 768, 1024 and 1440 px: keyboard, long searches, filters, previous names, close company numbers, loading and errors.
- The user reviews real browser screenshots of the first search and results screens before the rest is finished.
- Documentation keeps implementation consistency apart from search accuracy. Once the site has a database, measure the no-match search and its round trips before deciding on more optimisation.

**First screens reviewed, production approved (decided by the user, 28 Dec 2026):**

- Overall design direction approved for continued development. Final visual feedback comes before the frontend commit.
- Agreed: a distinct colour, icon and words for each status; company numbers in visual groups; the darker lavender Search button; "An independent demo, not a FileSure product."
- The Copy button always copies the original company number, and manual selection does too where possible.
- Headline: "Find the right company", not one naming five companies: that is too specific to this dataset, and the examples and results show the problem. Supporting text: "Search by company name, previous name or company number. Even if you're unsure of the spelling."
- Production database: the user first planned to run `docs/production-setup.md` themselves, then authorised the lead (28 Dec, evening) to do it with the existing migration and import scripts: check the target, stop unless it is empty, and never show a credential. The lead may also set up and redeploy Vercel if that can be done securely; otherwise the user does that step.
- The user asked the lead to continue independently to a working public application.
- Instead of a one-off script, the existing commands got `--plan`: production goes ahead without a person only when the real plan is exactly the approved one. No force option. Asked for by the user after reviewing the script, together with keeping real exit codes and errors visible.
- Done on 28 Dec: production is set up, the user put the `app_reader` address in Vercel, and the site connects only as `app_reader`. The live site gave the same answers as the tested code in 447 searches, and the right details for all 600 companies. Half of all live searches took about 0.16 seconds or less, also without a match, so no more optimisation for now. Numbers and limits: `analysis/benchmark/README.md`.
- The independent reviewer joined once the frontend was complete. Fixes from that review, with two small additions:
  - "None of them matches both Kerala and 2012." replaces "No company matches both…", which was untrue.
  - Company addresses in lower case open the company, and "tamilnadu" is read as Tamil Nadu.

**After the live site is stable (asked by the user, 28 Dec 2026):** the million-row benchmark, on a temporary local PostgreSQL only, separate from the deployed database. The live site, documentation and submission come first.

**How search and page fit together (contract approved by the user, 28 Dec 2026):** `docs/api-contract.md`. No pagination for 600 companies; the largest one-letter answer is 141. It must change before the data grows to many thousands.

- A state or year typed alone lists the matching companies.
- A typed state and year that disagree count equally, provided each result clearly says which one it matches.
- One or two letters: exact and prefix matches only, no typo or sound matching. If nothing matches, say something like "Try entering more of the company name", never that three letters are needed.
- The page says when the user's filters hide a company that fits what they typed.
- The database also checks the list of statuses, so data stays correct even when rows are added outside the importer. An index on company name is fine if it supports real queries.

**Setup (27 Dec 2026):** the public repository is `Rishi5301/filesure-company-search`, branch `main`; Vercel deploys from it to `filesure-company-search-gamma.vercel.app`. Work allowed now: Next.js foundation, GitHub checks, Neon development database. Production stays untouched. Before the commit, the user reviews the summary, test results, benchmark comparison and limitations.

**Database design (approved by the user, 27 Dec 2026):**

- Two tables hold the supplied facts: `company` and `old_name` (any number of old names per company). Two search tables, `search_name` and `word`, are rebuilt from them by every import. `import_log` records the file and the version of the rules.
- SQL finds candidates; TypeScript makes every final matching and ranking decision. Each rule exists once in production code, used by both import and search.
- One bad row stops the whole import. Companies missing from a new file also stop it, unless removals are explicitly allowed. Only one import can run at a time.
- Checks about this dataset (600 rows, 90 old names and so on) stay separate from the general database rules, so the design is not tied to 600 companies.
- Limits: 200 characters per search, 3 seconds per database query.
- Two or more old-name matches may come first when only they fit the typed year or state (`manthan 2023`).
- **No `pg_trgm` in the first release.** There are only 37 distinct words, so checking all of them is instant. Later it can supply candidates while our rules still decide: new indexes, one changed SQL condition and a threshold setting.
- **Rule for scaling:** SQL must never cut off candidates before ranking in a way that could drop the most relevant company. This matters most for very common words such as `chemicals`, which are the larger bottleneck and which `pg_trgm` does not solve.
- **After deployment:** benchmark a generated dataset of a million rows with realistic words. Measure word matching, candidate retrieval, data transfer and ranking separately, compare with `pg_trgm`, and explain the 0.5% of spellings that indexed retrieval missed.
- Order: temporary local PostgreSQL first, then the user reviews the schema, indexes, import checks and any difference from the experimental model. Neon and the commit each wait for the user's approval.

**Known constraints (checked 27 Dec 2026):** the Figma account is on the Starter plan; Figma's docs list about 20 read calls a month through the MCP server there, with file-writing tools exempt. The user says they have the Education plan, but the connected account still reports Starter. The project's Figma file can be read and edited (tested). Agent Teams is experimental, teammates do not see the lead's conversation, and closing the lead session stops them.

**Architecture:** page -> search API -> understand the query -> find candidates -> rank and explain.

- Only "find candidates" knows about PostgreSQL. It takes the cleaned words and returns every possible company, without a limit, so nothing relevant is lost before ranking. Filters are applied afterwards.
- Cleaning the query, ranking and "why this matched" are our own code outside the database, so they survive a change of search engine (ranking needs retuning).
- PostgreSQL stays the source of truth even if a search engine is added; that step also needs a sync job.
- Build one PostgreSQL version only. No Elasticsearch or Typesense code until it is needed.

**PostgreSQL features used:** `fuzzystrmatch` (edit distance) finds likely words, a GIN index on the word list finds names containing them, and primary keys handle exact company numbers. `pg_trgm` is a later step (see "Database design"). Full-text search is not used: it finds nothing for misspelt names and scores near-twins equally.

**Search order:** exact company number -> match typed words against the table of distinct words -> fetch names containing all of them -> rank and explain in TypeScript.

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

- [x] **Live page**: an `https://` link, not a file and not localhost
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
- **Short rows:** state + year + status together also separate all 132 same-name groups; dropping any one of them leaves ties.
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
- **Look:** white background on `/search` (the homepage adds a soft lavender and peach glow), large centred navy heading with one phrase in lavender, one rounded search card with a solid lavender Search button, pill-shaped example chips, near-black footer
- **Measured on the live site by the designer (27 Dec 2026):** body text `#545454`, secondary text `#6b6e78`, footer `#0a0d12`. Homepage headline 56px on laptop, 32px on phone. Search card corners 14px, Search button corners 6px. Active is green (`#15803d` on `#ecfdf3`); Strike Off, Amalgamated and Under Liquidation are all red (`#de1818` on `#fef2f2`).
- **Contrast:** white on lavender is 4.17:1, below the 4.5:1 guideline for small text; the hover shade `#864d94` passes at about 6:1.
- **Formats:** dates as `6 Oct 2026`; money in Indian units (`₹75L`, `₹13,532.54 Cr`)
