# How the search and the page fit together

**Status: approved by the user, 28 Dec 2026.** Everything here is built and tested. The examples are real answers over our 600 companies.

**The search decides, the page presents.** The search returns facts and reasons as data. The page chooses wording and layout. It never re-orders or groups results, and never guesses why something matched.

## Two answers

| Page | Address | Server function |
|---|---|---|
| Search | `/?q=manthan+logistics+2012&state=&status=` | `search(db, q, filters)` returns `SearchResponse` |
| Company | `/company/U36240MH2012PTC125756?q=...` | `companyPage(db, number)` returns `CompanyPage`, or `null` (page not found) |

The page is rendered on the server and calls these functions directly. `GET /api/search` returns the same `SearchResponse` as JSON from the same function, so the live site can be tested without a browser.

## The shape

This is `src/search/types.ts`, copied in full.

```ts
/** Every fact we hold about a company: enough for its own page. */
export interface Company {
  companyNumber: string
  name: string
  oldNames: string[]
  state: string
  status: string
  incorporated: string // YYYY-MM-DD
  paidUpCapitalInr: number
  /** Companies in the whole register with exactly this registered name, this one included. */
  sameName: number
}

export interface Filters { state?: string; status?: string }

/** How many matches have this state and status, before any filter. */
export interface CountRow { state: string; status: string; count: number }

export type Kind =
  | 'empty' // nothing typed, or only symbols
  | 'too-long'
  | 'none' // see tryInstead
  | 'name-short' // nothing found, and only words of 1 or 2 letters were typed: suggest typing more of the name
  | 'name' // results can still be empty when the filters hide them all: compare totalWithoutFilters
  | 'facts' // only a state, a year or both were typed: see SearchResponse
  | 'number' // exactly this company number
  | 'number-close' // no exact match; possible matches with the differences marked. Never open one automatically
  | 'number-part' // part of a company number
  | 'number-short' // fewer than 5 characters of a company number
  | 'number-none' // looks like a company number, and nothing is close

/** Why a company is in the results. `matchedOldName` says whether it was its old name that matched. */
export type Match =
  | 'exact' // the whole registered name
  | 'ending' // same name apart from Private, Limited or India, or no ending was typed
  | 'more-words' // has everything typed, and more words
  | 'beginning' // nothing misspelt, but at least one typed word is only the beginning of a word in the name: ma -> Manthan
  | 'spelling' // at least one correction, listed in the result's readAs. Also when another word is only a beginning
  | 'number' // the company number: exactly, closely or partly, as `kind` says
  | 'facts' // fits everything typed; `fits` says whether that was a state, a year or both

/** A correction: jaldara -> jaldhara, or blue peak -> bluepeak. Never the beginning of a word: ma -> manthan is not listed. */
export interface ReadAs { typed: string; used: string }

export interface Result extends Company {
  match: Match
  readAs: ReadAs[]
  /** The old name that matched, or null when the current name did. */
  matchedOldName: string | null
  /** For `matchedOldName`: another company has this name today. Pvt and Private, Ltd and Limited count as the same. */
  oldNameUsedToday: boolean
  /** Which typed state or year this company fits. */
  fits: { state: boolean; year: boolean }
  /** For number-close: positions to highlight in the typed and the real number. */
  differs: { typed: number[]; actual: number[] } | null
  /** Position in `groups`. Null for every result when `groups` is empty, because no name was typed. */
  group: number | null
  /** Results with the same tier are equally relevant; their order is Active, newest, company number. */
  tier: number
}

/** Companies whose matching name is the same apart from Private, Limited and India. */
export interface Group {
  name: string // "Manthan Logistics"
  size: number
  /** How many of the typed state and year these companies fit. Fitting companies form their own group, placed first. */
  fits: number
  /** Exact names used by several companies, counted over the whole register. Skips companies matched by an old name. */
  sharedNames: { name: string; companies: number }[]
}

export interface FactCounts { state: number; year: number; both: number }

/** A state, year or other number typed with a name or alone. Selected filters win over these. */
export interface Hints {
  states: string[]
  years: string[]
  /** Other numbers, which we did not use. */
  ignored: string[]
  /** Companies that fit, before the filters, and how many of those the filters hide. */
  found: FactCounts
  hidden: FactCounts
}

/** query is the complete search to run; count is exactly how many companies it will show with the same filters. */
export interface Suggestion { query: string; count: number }

export interface CompanyPage {
  company: Company
  /** Others with exactly this name. */
  sameName: Company[]
  oldNames: { name: string; usedTodayBy: Company[] }[]
}

/**
 * For kind "facts" (kerala, 2012, kerala 2012):
 * - results: companies that fit everything typed. Two states or two years mean either one; a state and a year mean both.
 * - match is "facts" and fits says what each company fits. groups is empty, and all results share one tier.
 * - hints.found counts companies in the whole register: in the state, in the year, and in both.
 * - totalWithoutFilters counts those that fit everything typed, before the filters.
 * - When no company fits both, results is empty, hints.found still has each count, and tryInstead offers each fact alone.
 */
export interface SearchResponse {
  kind: Kind
  /** Best first. To show groups: go through `groups` and take the results with that group number, in this order. */
  results: Result[]
  /** Filled for kind "name" when there are results, otherwise empty. For one typed word: largest first, then alphabetical. */
  groups: Group[]
  /** Matches before the filters. Minus results.length, this is how many the filters hide. */
  totalWithoutFilters: number
  /** Spelling corrections that all the best results share. A result can have others of its own. */
  readAs: ReadAs[]
  hints: Hints | null
  /** When nothing fits everything typed: searches that do find something. */
  tryInstead: Suggestion[]
  /**
   * For one typed word: words that complete the name, largest first.
   * A count can be 1 or 2 more than the group's size: a company whose current and old name both match is shown once.
   */
  nextWords: (Suggestion & { word: string })[]
  /** All matches before the filters, by state and status. Add them up with countFor and choices in filters.ts. */
  counts: CountRow[]
}
```

## Rules both sides rely on

1. **Groups** hold companies with the same base name, using the old name when that is what matched. Companies that fit a typed state or year form their own group, placed first.
2. **Group order:** for one typed word, largest first, then alphabetical. Otherwise, best match first.
3. **`group` and `groups` always agree.** When `groups` has entries, every result points at one of them, and each `size` equals the results pointing at it. When `groups` is empty, every result's `group` is null. That is the case for company numbers and for a state or year alone.
4. **Only a state or year typed** gives `kind: "facts"`. Two states or two years mean either one; a state and a year mean both.
5. **Same `tier` means equally relevant.** The page must not present one of them as the likelier, for example among equally close company numbers.
6. **`sharedNames` counts the whole dataset,** so "5 share this exact name" stays true when a filter hides some. It skips companies matched by an old name. The page shows it once, not once per group.
7. **`count` in a suggestion is exactly what the user sees after clicking.** It can be 1 or 2 higher than the group on the current page, because a company matching by both its old and its current name is shown once.
8. **Filters win over hints.** `found` counts before the filters and `hidden` says how many of those they hide. `found.year: 0` means no matching company is from that year.
9. **Conflicting state and year:** `found.both: 0` with `found.state: 1` and `found.year: 1` means two different companies each fit one fact. Each result's `fits` says which.
10. **`match: "beginning"` is not a correction.** The page shows "You typed … We searched for …" only for entries in `readAs`.
11. **`usedTodayBy` and `oldNameUsedToday`** treat Pvt and Private, and Ltd and Limited, as equal.

## Filter counts

`counts` is a small table: how many matches have each state and status, **always before any filter**. Two functions in `src/search/filters.ts` read it. The search filters its own results with the same rule, so the numbers cannot disagree.

- **A count in one menu keeps the other filter and ignores its own.** With status Active selected, each state's number is what that state would show with Active kept. So changing from one state to another also shows the right number.
- **Choices that would show nothing stay listed, with 0,** and the page disables them. A choice that is already selected is never disabled, so it can always be cleared.
- **"Show N companies" on the phone:** the filter sheet keeps the unapplied choices to itself and calls `countFor(counts, choices)`. It needs no request. Tapping the button puts the choices in the address, which runs the real search and shows exactly N companies. Closing the sheet without tapping changes nothing.

For `manthan logistics 2012` (7 matches):

| State chosen | Status chosen | Button shows |
|---|---|---|
| Any | Any | 7 |
| Any | Active | 4 |
| Karnataka | Any | 1 |
| Karnataka | Active | 1 |

State menu with no status chosen: Karnataka 1, Kerala 1, Maharashtra 1, Rajasthan 2, Telangana 2.

State menu with Active chosen: Karnataka 1, Kerala 0, Maharashtra 0, Rajasthan 1, Telangana 2.

## Examples

### 1. A year typed with a name

`/?q=manthan+logistics+2012`

The page shows "Matches your search year, 2012", then "Other years". Results cut to the first of each group, with every field.

```json
{
  "kind": "name",
  "hints": {
    "states": [],
    "years": ["2012"],
    "ignored": [],
    "found": {"state":0,"year":1,"both":0},
    "hidden": {"state":0,"year":0,"both":0}
  },
  "groups": [
    {
      "name": "Manthan Logistics",
      "size": 1,
      "fits": 1,
      "sharedNames": [{"name":"Manthan Logistics Private Limited","companies":5}]
    },
    {
      "name": "Manthan Logistics",
      "size": 6,
      "fits": 0,
      "sharedNames": [{"name":"Manthan Logistics Private Limited","companies":5}]
    }
  ],
  "results": [
    {
      "companyNumber": "U36240MH2012PTC125756",
      "name": "Manthan Logistics Private Limited",
      "state": "Maharashtra",
      "status": "Amalgamated",
      "incorporated": "2012-01-07",
      "paidUpCapitalInr": 12900000,
      "oldNames": [],
      "sameName": 5,
      "tier": 0,
      "group": 0,
      "match": "ending",
      "readAs": [],
      "matchedOldName": null,
      "oldNameUsedToday": false,
      "fits": {"state":false,"year":true},
      "differs": null
    },
    {
      "companyNumber": "U10578RJ2006PTC147813",
      "name": "Manthan Logistics Private Limited",
      "state": "Rajasthan",
      "status": "Active",
      "incorporated": "2006-11-19",
      "paidUpCapitalInr": 14600000,
      "oldNames": [],
      "sameName": 5,
      "tier": 1,
      "group": 1,
      "match": "ending",
      "readAs": [],
      "matchedOldName": null,
      "oldNameUsedToday": false,
      "fits": {"state":false,"year":false},
      "differs": null
    }
  ],
  "totalWithoutFilters": 7,
  "counts": [
    {"state":"Maharashtra","status":"Amalgamated","count":1},
    {"state":"Rajasthan","status":"Active","count":1},
    {"state":"Telangana","status":"Active","count":2},
    {"state":"Karnataka","status":"Active","count":1},
    {"state":"Kerala","status":"Amalgamated","count":1},
    {"state":"Rajasthan","status":"Amalgamated","count":1}
  ]
}
```

### 2. A filter that hides the typed year

`/?q=manthan+logistics+2012&status=Active`

`hidden.year: 1` lets the page say "1 company from 2012 is hidden by your filters". `counts` is the same as in example 1, because it is always before filters. The 4 results are left out.

```json
{
  "kind": "name",
  "hints": {
    "states": [],
    "years": ["2012"],
    "ignored": [],
    "found": {"state":0,"year":1,"both":0},
    "hidden": {"state":0,"year":1,"both":0}
  },
  "totalWithoutFilters": 7,
  "counts": [
    {"state":"Maharashtra","status":"Amalgamated","count":1},
    {"state":"Rajasthan","status":"Active","count":1},
    {"state":"Telangana","status":"Active","count":2},
    {"state":"Karnataka","status":"Active","count":1},
    {"state":"Kerala","status":"Amalgamated","count":1},
    {"state":"Rajasthan","status":"Amalgamated","count":1}
  ]
}
```

### 3. Matches on current and previous names

`/?q=harbourly+electricals`

The page says "4 current-name matches · 3 previous-name matches", counting the results by whether `matchedOldName` is null. Shortened to the first of each kind and to the fields that matter here.

```json
{
  "kind": "name",
  "groups": [{"name":"Harbourly Electricals","size":7,"fits":0,"sharedNames":[]}],
  "results": [
    {
      "companyNumber": "U78609RJ2019PTC145210",
      "name": "Harbourly Electricals Private Limited",
      "state": "Rajasthan",
      "incorporated": "2019-09-22",
      "match": "ending",
      "matchedOldName": null,
      "fits": {"state":false,"year":false},
      "group": 0,
      "tier": 0
    },
    {
      "companyNumber": "U80635KL2019PTC169733",
      "name": "Vasundhra Healthcare Private Limited",
      "state": "Kerala",
      "incorporated": "2019-10-05",
      "match": "ending",
      "matchedOldName": "Harbourly Electricals Pvt Ltd",
      "fits": {"state":false,"year":false},
      "group": 0,
      "tier": 2
    }
  ],
  "totalWithoutFilters": 7
}
```

### 4. State and year that point to different companies

`/?q=manthan+logistics+kerala+1997`

Both come first as equals (same `tier`), and `fits` says which one each matches. Shortened to the first three results.

```json
{
  "kind": "name",
  "hints": {
    "states": ["Kerala"],
    "years": ["1997"],
    "ignored": [],
    "found": {"state":1,"year":1,"both":0},
    "hidden": {"state":0,"year":0,"both":0}
  },
  "groups": [
    {
      "name": "Manthan Logistics",
      "size": 2,
      "fits": 1,
      "sharedNames": [{"name":"Manthan Logistics Private Limited","companies":5}]
    },
    {
      "name": "Manthan Logistics",
      "size": 5,
      "fits": 0,
      "sharedNames": [{"name":"Manthan Logistics Private Limited","companies":5}]
    }
  ],
  "results": [
    {
      "companyNumber": "U16488TG1997PTC100685",
      "name": "Manthan Logistics Private Limited",
      "state": "Telangana",
      "incorporated": "1997-10-23",
      "match": "ending",
      "matchedOldName": null,
      "fits": {"state":false,"year":true},
      "group": 0,
      "tier": 0
    },
    {
      "companyNumber": "U10105KL2018PLC137675",
      "name": "Manthan Logistics Limited",
      "state": "Kerala",
      "incorporated": "2018-02-17",
      "match": "ending",
      "matchedOldName": null,
      "fits": {"state":true,"year":false},
      "group": 0,
      "tier": 0
    },
    {
      "companyNumber": "U10578RJ2006PTC147813",
      "name": "Manthan Logistics Private Limited",
      "state": "Rajasthan",
      "incorporated": "2006-11-19",
      "match": "ending",
      "matchedOldName": null,
      "fits": {"state":false,"year":false},
      "group": 1,
      "tier": 1
    }
  ]
}
```

### 5. A corrected spelling

`/?q=jaldara+trading`

The page says: You typed "jaldara". We searched for "jaldhara".

```json
{
  "kind": "name",
  "readAs": [{"typed":"jaldara","used":"jaldhara"}],
  "groups": [{"name":"Jaldhara Trading","size":1,"fits":0,"sharedNames":[]}],
  "results": [
    {
      "companyNumber": "U24017WB2005PTC127948",
      "name": "Jaldhara Trading Private Limited",
      "state": "West Bengal",
      "incorporated": "2005-06-16",
      "match": "spelling",
      "matchedOldName": null,
      "fits": {"state":false,"year":false},
      "group": 0,
      "tier": 0
    }
  ]
}
```

### 6. One word: groups and suggestions

`/?q=kaveriya`

Cut to 3 of the groups and 3 suggestions. All 28 results are in the real answer.

```json
{
  "kind": "name",
  "groups": [
    {
      "name": "Kaveriya Chemicals",
      "size": 6,
      "fits": 0,
      "sharedNames": [
        {"name":"Kaveriya Chemicals Private Limited","companies":3},
        {"name":"Kaveriya Chemicals India Private Limited","companies":2}
      ]
    },
    {
      "name": "Kaveriya Trading",
      "size": 6,
      "fits": 0,
      "sharedNames": [{"name":"Kaveriya Trading Private Limited","companies":5}]
    },
    {
      "name": "Kaveriya Electricals",
      "size": 3,
      "fits": 0,
      "sharedNames": [{"name":"Kaveriya Electricals Private Limited","companies":2}]
    }
  ],
  "totalWithoutFilters": 28,
  "nextWords": [
    {"word":"chemicals","query":"kaveriya chemicals","count":6},
    {"word":"trading","query":"kaveriya trading","count":6},
    {"word":"electricals","query":"kaveriya electricals","count":3}
  ]
}
```

### 7. Two letters

`/?q=ma`

Finds words that begin with "ma", without guessing at typos. This is `beginning`, not a spelling correction, so `readAs` is empty and the page shows no correction message. 33 results; cut to 2 groups and the first result.

```json
{
  "kind": "name",
  "readAs": [],
  "groups": [
    {
      "name": "Manthan Logistics",
      "size": 7,
      "fits": 0,
      "sharedNames": [{"name":"Manthan Logistics Private Limited","companies":5}]
    },
    {
      "name": "Manthan Infra",
      "size": 4,
      "fits": 0,
      "sharedNames": [{"name":"Manthan Infra Private Limited","companies":2}]
    }
  ],
  "results": [
    {
      "companyNumber": "U10578RJ2006PTC147813",
      "name": "Manthan Logistics Private Limited",
      "state": "Rajasthan",
      "incorporated": "2006-11-19",
      "match": "beginning",
      "matchedOldName": null,
      "fits": {"state":false,"year":false},
      "group": 0,
      "tier": 0
    }
  ],
  "totalWithoutFilters": 33
}
```

### 8. Two letters that find nothing

`/?q=qq`

The page says something like "Try entering more of the company name".

```json
{"kind":"name-short","results":[],"groups":[],"totalWithoutFilters":0}
```

### 9. Only a state

`/?q=kerala`

52 results, all in one tier; cut to the first. `counts` cut to 3 rows.

```json
{
  "kind": "facts",
  "hints": {
    "states": ["Kerala"],
    "years": [],
    "ignored": [],
    "found": {"state":52,"year":0,"both":0},
    "hidden": {"state":0,"year":0,"both":0}
  },
  "groups": [],
  "results": [
    {
      "companyNumber": "U67848KL2024PTC159732",
      "name": "Zephyrus Steels Private Limited",
      "state": "Kerala",
      "incorporated": "2024-09-14",
      "match": "facts",
      "matchedOldName": null,
      "fits": {"state":true,"year":false},
      "group": null,
      "tier": 0
    }
  ],
  "totalWithoutFilters": 52,
  "counts": [
    {"state":"Kerala","status":"Active","count":29},
    {"state":"Kerala","status":"Strike Off","count":6},
    {"state":"Kerala","status":"Amalgamated","count":12}
  ]
}
```

### 10. Only a year

`/?q=2012`

15 results; cut to the first.

```json
{
  "kind": "facts",
  "hints": {
    "states": [],
    "years": ["2012"],
    "ignored": [],
    "found": {"state":0,"year":15,"both":0},
    "hidden": {"state":0,"year":0,"both":0}
  },
  "groups": [],
  "results": [
    {
      "companyNumber": "U54185TN2012PLC152745",
      "name": "Yashodeep Agro Limited",
      "state": "Tamil Nadu",
      "incorporated": "2012-10-17",
      "match": "facts",
      "matchedOldName": null,
      "fits": {"state":false,"year":true},
      "group": null,
      "tier": 0
    }
  ],
  "totalWithoutFilters": 15
}
```

### 11. A state and a year, no name

`/?q=kerala+2012`

Only companies that fit both. `found` still says how many fit each one.

```json
{
  "kind": "facts",
  "hints": {
    "states": ["Kerala"],
    "years": ["2012"],
    "ignored": [],
    "found": {"state":52,"year":15,"both":1},
    "hidden": {"state":0,"year":0,"both":0}
  },
  "groups": [],
  "results": [
    {
      "companyNumber": "U67470KL2012PTC111371",
      "name": "Girnar Infra Private Limited",
      "state": "Kerala",
      "incorporated": "2012-06-22",
      "match": "facts",
      "matchedOldName": null,
      "fits": {"state":true,"year":true},
      "group": null,
      "tier": 0
    }
  ],
  "totalWithoutFilters": 1
}
```

### 12. A state and a year that no company shares

`/?q=kerala+1988`

Nothing fits both, so the page offers each one alone.

```json
{
  "kind": "facts",
  "hints": {
    "states": ["Kerala"],
    "years": ["1988"],
    "ignored": [],
    "found": {"state":52,"year":15,"both":0},
    "hidden": {"state":0,"year":0,"both":0}
  },
  "results": [],
  "totalWithoutFilters": 0,
  "tryInstead": [{"query":"kerala","count":52},{"query":"1988","count":15}]
}
```

### 13. An exact company number

`/?q=U36240MH2012PTC125756`

The page says it is an exact company-number match. It does not open by itself.

```json
{
  "kind": "number",
  "groups": [],
  "results": [
    {
      "companyNumber": "U36240MH2012PTC125756",
      "name": "Manthan Logistics Private Limited",
      "state": "Maharashtra",
      "incorporated": "2012-01-07",
      "match": "number",
      "matchedOldName": null,
      "fits": {"state":false,"year":false},
      "group": null,
      "tier": 0
    }
  ],
  "totalWithoutFilters": 1
}
```

### 14. A company number with two digits swapped

`/?q=U36240MH2012PTC125765`

`differs` gives the positions to highlight, counted from 0.

```json
{
  "kind": "number-close",
  "results": [
    {
      "companyNumber": "U36240MH2012PTC125756",
      "name": "Manthan Logistics Private Limited",
      "state": "Maharashtra",
      "status": "Amalgamated",
      "incorporated": "2012-01-07",
      "paidUpCapitalInr": 12900000,
      "oldNames": [],
      "sameName": 5,
      "tier": 0,
      "group": null,
      "match": "number",
      "readAs": [],
      "matchedOldName": null,
      "oldNameUsedToday": false,
      "fits": {"state":false,"year":false},
      "differs": {"typed":[19,20],"actual":[19,20]}
    }
  ],
  "totalWithoutFilters": 1
}
```

### 15. Nothing matches every word

`/?q=kaveriya+agro`

The page shows both as buttons, with the number of companies each will show.

```json
{
  "kind": "none",
  "results": [],
  "totalWithoutFilters": 0,
  "tryInstead": [{"query":"kaveriya","count":28},{"query":"agro","count":59}]
}
```

### 16. A company page

`/company/U80635KL2019PTC169733`

`usedTodayBy` lists companies that have the old name now. Shortened to the first of them.

```json
{
  "company": {
    "companyNumber": "U80635KL2019PTC169733",
    "name": "Vasundhra Healthcare Private Limited",
    "state": "Kerala",
    "status": "Active",
    "incorporated": "2019-10-05",
    "paidUpCapitalInr": 36300000,
    "oldNames": ["Harbourly Electricals Pvt Ltd"],
    "sameName": 2
  },
  "sameName": [
    {
      "companyNumber": "U69439KL2013PTC117536",
      "name": "Vasundhra Healthcare Private Limited",
      "state": "Kerala",
      "status": "Under Liquidation",
      "incorporated": "2013-07-28",
      "paidUpCapitalInr": 20200000,
      "oldNames": [],
      "sameName": 2
    }
  ],
  "oldNames": [
    {
      "name": "Harbourly Electricals Pvt Ltd",
      "usedTodayBy": [
        {
          "companyNumber": "U78609RJ2019PTC145210",
          "name": "Harbourly Electricals Private Limited",
          "state": "Rajasthan",
          "status": "Active",
          "incorporated": "2019-09-22",
          "paidUpCapitalInr": 15100000,
          "oldNames": [],
          "sameName": 1
        }
      ]
    }
  ]
}
```

## Address, history and fast changes

- **The address holds the whole search.** Reloading, sharing or bookmarking it gives the same result. A new search or filter adds one step to the browser history; typing alone does not.
- **A new search text clears the filters,** because they were chosen for the previous results. Suggestions keep them.
- **Searches run on Enter or the Search button,** not on every letter. Half-typed words would show results that jump around.
- **Fast changes:** Next.js drops an older answer when a newer search starts. Tested on a throwaway page: a 2.5-second search never replaced the newer one.
- **While waiting,** the previous results stay visible but dimmed, and the button shows it is working. They are titled with their own search text, so they are never labelled with words they do not answer.
- **Back button:** the same test restored the results, search text and scroll position with no new request.
- **"Back to results"** on the company page is a link built from its `q`, `state` and `status`, so it also works for shared links. It shows the search text, not a count.

## Pagination

None for 600 companies. Measured on a local database, as JSON of the whole answer; the finished page will be larger.

| Search | Largest | Companies | JSON | Compressed |
|---|---|---|---|---|
| One whole word | `chemicals` | 70 | 30 KB | 3.5 KB |
| One letter | `t` | 141 | 63 KB | 6.4 KB |
| Two letters | `ch` | 90 | 42 KB | 4.5 KB |
| One state | `Delhi` | 70 | 25 KB | 2.6 KB |
| One year | `1997` | 23 | 9 KB | 1.3 KB |
| Two states | `Delhi Uttar Pradesh` | 140 | 50 KB | 4.7 KB |
| All ten states typed together | | 600 | 214 KB | 17.9 KB |

Server time was 10 ms or less for each. This does not hold for a much larger register: if one letter kept the same share, `t` would match about 235,000 of a million companies (an estimate, not measured). Before then, rank and count in SQL, then page by whole groups, never through the middle of one, and never cut before ranking. The filter counts would then come from SQL too, in the same shape.

## Errors

| Case | Answer |
|---|---|
| Nothing typed, too long, no match | A normal answer with its `kind`; the page explains it |
| Unknown filter value in the address | No results, with "clear filters" |
| Unknown company number in the address | Page not found |
| Database slow or unavailable | The page's error screen with "Try again", keeping the search. `/api/search` returns 503 with no internal details |

## Left out on purpose

A data-fetching library, a state-management library, a schema-validation library, our own cache, live results while typing, and a separate company API. Nothing here needs them.
