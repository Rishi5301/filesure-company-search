# Company search

A search page over 600 made-up Indian companies. It finds the right one even when the name is misspelt, has changed, or is shared by several companies, and it says why each result matched.

**Live page:** https://filesure-company-search-gamma.vercel.app

Built for the FileSure take-home. All companies are fictional, and this is not a FileSure product.

## Try these searches

| Search | What it shows |
|---|---|
| `manthan logistics 2012` | Seven similar companies, five with exactly the same name. The one from 2012 comes first, the others stay visible |
| `harbourly electricals` | Four companies with this name today, and three that used to have it |
| `jaldara trading` | A misspelling, read as "jaldhara" |
| `U16488TG1997PTC100658` | A company number with two digits swapped. It shows the closest company and marks the difference, but never opens it by itself |
| `kaveriya` | Only the brand: all 28 companies, grouped by name |

## Run it

You need Node 22. There is nothing else to install: the local database is a temporary PostgreSQL that comes with the packages.

1. `npm ci`
2. `npm run local`, and leave it running. It starts the database, loads the 600 companies and prints a `DATABASE_URL=...` line.
3. Copy that line into a new file called `.env.local`.
4. In a second terminal: `npm run dev`, then open http://localhost:3000.

The address changes each time `npm run local` starts, so repeat step 3 after a restart.

| Command | What it does |
|---|---|
| `npm test` | Search, import and database tests, on their own temporary database |
| `npm run test:e2e` | Builds the app and tests it in a browser. Once per computer first: `npx playwright install --only-shell chromium` |
| `npm run benchmark` | Runs 19,350 searches and compares them with the approved rules |
| `npm run typecheck` | Checks the types |

GitHub runs all of these on every push.

## How one search works

Example: `jaldara trading`

1. **The page** (`app/page.tsx`) reads the search and filters from its own address, so every result can be shared, and calls `search()`. The same answer is available at `/api/search?q=...`.
2. **Understand** (`src/search/rules.ts`): the text is cleaned ("Pvt" becomes "private") and split into name words, states, years and company numbers.
3. **Find candidates** (`src/search/candidates.ts`): PostgreSQL compares each word with the 37 different words used in names. "jaldara" is close to "jaldhara". It then fetches every name that contains both words.
4. **Rank and explain** (`src/search/search.ts`): our code orders the candidates, groups similar names and records the reason, here "spelling".
5. **The page** shows the company, and says that "jaldara" was read as "jaldhara".

`docs/api-contract.md` describes the full answer, with real examples.

## Main decisions

- **PostgreSQL, not a search engine.** With 600 companies it found about as much as Typesense and Elasticsearch in our tests: more real misspellings, slightly fewer double typing mistakes, with one less system to run. Only `candidates.ts` knows about PostgreSQL, so a search engine can replace it later. The comparison is in `task.md`.
- **The database finds, our code decides.** SQL returns every possible match, and TypeScript ranks them. No good match is cut off before it is ranked, and each rule is written once.
- **Never guess between equals.** When five companies share a name, all five are shown with the facts that tell them apart: date, state, number and status. Nothing is called the "best match".
- **A year or state in the search is a hint.** Companies that fit come first and the rest stay visible. Filters chosen by the user always win.
- **Nonsense finds nothing.** The page then suggests searches that do work.
- **The site can only read.** It uses a database role that cannot change anything. Imports use another role, check every row, and save all of it or none.

## How it was tested

Two different questions, kept apart. Details, sample sizes and limits are in `analysis/benchmark/README.md`.

- **Accuracy: does the right name come first?**
  - Exact names: 100% of 600.
  - One random typing mistake: 100% of 260. Two: 93.8% of 260.
  - Names respelt the way people really write Indian words: 93.6% of 342.
  - Two such changes, on searches not used to choose the rules: 87.7% of 260. Three: 63.5% of 260.
- **Consistency: does the real search follow the approved rules?** 19,350 searches, 1 known and explained difference. This says nothing about accuracy: both could be wrong in the same way.

Browser tests cover seven widths from 320 to 1440 px, keyboard use, filters, slow searches and a missing database. Only Chromium was tested, not Safari, Firefox or a real screen reader.

## Known limits

- State names must be spelt correctly. `UP` and `kerela` are not recognised.
- Extra words such as "and" or "LLP", or a full date such as `23 Oct 1997`, find nothing directly. The page suggests a search that works.
- A name typed with a wrong or partial company number lists every company with that name, and says the number was not used.
- If a name and a complete company number disagree, the number wins and the page does not mention it. Of two numbers, only the first is used.
- "Back to results" returns to the top of the list. The browser's Back button keeps your place.
- The page needs JavaScript.
- All results are on one page. That is fine for 600 companies (one letter finds 141 at most), but not for millions. Ranking and counting would then move into SQL, with paging. A small trial with 40,000 invented companies showed why: a word shared by 5,876 of them took 5.8 seconds, only 0.05 of them in the database.
- There is no limit on how many searches one visitor can make.

## Where things are

| Folder or file | What it is |
|---|---|
| `app/` | The pages and `/api/search` |
| `src/search/` | The search |
| `db/migrations/`, `scripts/` | Tables, import and checks |
| `test/`, `analysis/benchmark/` | Tests and measurements |
| `docs/production-setup.md` | How the live database is set up |
| `task.md` | The brief, and every decision with its date |
| `ai-chats/` | The AI conversations, see below |

## Reading the AI conversations

The Claude Code chats are copied word for word by `scripts/export_chats.py`. Nobody rewrote or shortened a message.

- **Start with** `lead-14057ee0.md`, the main conversation. Then `teammate-designer.md` and `teammate-search-engineer.md`, where the applicant also spoke to those agents directly.
- **Search for `## User (`** to jump between the applicant's messages.
- The files are large. If GitHub shows one as plain text or not at all, use its "Raw" button.
- **Left out:** what each tool printed is replaced by its length, because it is mostly file contents and logs. The commands themselves are there. Passwords, database addresses, emails, a personal link and private words are replaced by a marker.
- **Not exported:** two short Claude Code sessions, one that only checked usage and one that only tried to sign in to Neon.

## Credit

Some benchmark spellings come from the [Dakshina dataset](https://github.com/google-research-datasets/dakshina) by Google Research, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The files derived from it are listed in `analysis/benchmark/README.md`.
