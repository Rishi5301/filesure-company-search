# Search benchmark

Fixed searches that answer two separate questions. Do not mix them up:

1. **Accuracy: does the search find the right company?** `run.py` scores saved answers against the known right ones. See "Accuracy".
2. **Consistency: does the real search behave like the approved rules?** `npm run benchmark` compares it with the experimental model, `rules.py`. A perfect result only means that both give the same answers, including the same mistakes. See "Consistency".

Speed is measured separately by `latency.ts`. See "Speed".

## Run

Python 3.10+, standard library only.

```
python3 run.py                                              # rules as first proposed (the baseline)
python3 run.py --rules decided                              # the approved rules
python3 cases.py                                            # 61 hand-written searches with exact expected answers
python3 run.py --results FILE                               # score another system's saved answers
python3 india_study.py                                      # decision 4: how to treat the word India
python3 sound_study.py                                      # decision 5: sound matching, about 90 seconds
```

`--results` expects `{"set name": [answer, ...]}` with one answer per search, in the order of `queries.json`. An answer is a list of groups of company numbers, best first; companies in one group are equally right.

## Files

| File | What it is |
|---|---|
| `rules.py` | Model of the ranking rules, with switches for India, sound matching and year/state hints |
| `run.py` | Scores a set of answers |
| `queries.json` | The fixed searches |
| `cases.py`, `cases.json` | Hand-written searches and their exact expected answers under the decided rules |
| `words.json` | Words for the second part of the sound study, unrelated to our data |
| `codes.json` | PostgreSQL's Soundex and Double Metaphone code for each word |
| `baseline.json` | Scores and answers of the rules as first proposed. Do not overwrite |
| `candidate.json` | Scores and answers of the approved rules |
| `make_queries.py` | Built `queries.json` and `words.json` with a fixed seed; needs the Dakshina files |
| `make_codes.js` | Built `codes.json`; needs a PostgreSQL with `fuzzystrmatch` |
| `postgres.json` | Answers of the real search, written by `npm run benchmark` |
| `latency.ts` | Times the search on the Neon development database, read-only |
| `first-run/` | The first scripts and their output, including the original 78 misspellings and the first 46 hand-written cases |

## Scores

Each is a percentage of the searches in a set.

- **first**: the top group is exactly the right name, or contains the right company
- **shared**: the right one is in the top group, next to a different name
- **lower**: found, but something else ranks above it
- **wrong**: results shown, but the right one is missing
- **nothing**: no results. This is the right answer for sets starting with `none_`

`old_name` is also split in two, because an exact current name rightly comes before an exact old name:

- `old_name_unused` (37): nobody has the name today, so the company must be in the top group.
- `old_name_in_use` (53): another company has exactly this name today. **first** means those companies form the top group and the wanted one is in the group straight after.

The combined `old_name` row (41% first) keeps the original scoring. `baseline.json` was saved before the split, so its stored scores have only that row; `run.py --results baseline.json` shows all three.

Sets that add a fact to the name:

- `name_and_year`, `name_and_state`: **first** means the company is in the top group. **lower** here is the India penalty: a company with the same name, without India, also fits the year or state.
- `name_and_state_none_fits`, `name_and_other_number`: the plain name results must still appear.
- `label_and_number`: "CIN" plus the last six digits.
- `state_filter_conflict`: the typed state differs from the selected filter, and the filter wins.

These sets were added later, so `baseline.json` has no answers for them. The baseline rules find nothing for any of them.

## Accuracy

How often the right name comes first, in percent. "Built" is the real search, scored from `postgres.json` on 28 December 2026.

| Set | Searches | First proposed rules | Built |
|---|---|---|---|
| `exact_name` | 600 | 100 | 100 |
| `typos_1`, one random typo | 260 | 100 | 100 |
| `typos_2`, two random typos | 260 | 93.1 | 93.8 |
| `real_spellings`, as people wrote them | 342 | 81.0 | 93.6 |
| `real_changes_1` | 260 | 98.1 | 98.1 |
| `real_changes_2` | 260 | 80.8 | 88.5 |
| `real_changes_3` | 260 | 28.8 | 65.4 |
| `confirm_real_changes_2`, not used to choose the rules | 260 | 77.7 | 87.7 |
| `confirm_real_changes_3`, not used to choose the rules | 260 | 25.4 | 63.5 |
| `old_name_unused` | 37 | 100 | 100 |
| `number_1_mistakes` | 600 | 100 | 100 |
| `number_2_mistakes` | 600 | 99.7 | 99.7 |

In these sets, a search that misses finds nothing; it does not show wrong companies instead. The other way round, real words that match no company correctly find nothing in 99.7% of 3,000 searches (`none_real_word`, `none_confirm_real_word`).

## Consistency

`npm run benchmark` runs the same searches through the TypeScript and PostgreSQL search on a temporary local database. It fails if any answer, group or order differs from `candidate.json`, apart from the differences listed at the top of `test/benchmark.ts`. The answers are saved in `postgres.json`, and `run.py --results analysis/benchmark/postgres.json` scores them.

Result: 19,350 searches, 1 difference. `lakshadweep healthcare` finds companies in the real search and nothing in the model. The real search knows every Indian state and territory, so it reads Lakshadweep as a state and searches for "healthcare". The model knows only the 10 states in the data and reads it as part of a name. We kept the real behaviour.

Three rules were decided after this model and are not in it, nor in any benchmark search: a state or year typed alone lists its companies, words of 1 or 2 letters match only exactly or by their beginning, and symbols alone count as nothing typed. `test/search.test.ts` covers them.

## Speed

Measured on 28 December 2026 with `latency.ts`, from a computer in India to the Neon development database in Singapore: 20 different searches of each kind, one at a time, after a warm-up. Milliseconds, p50 / p95.

| Kind | SQL queries | Database execution | Full HTTP request |
|---|---|---|---|
| common word | 2 | 1.0 / 1.2 | 301 / 560 |
| exact name | 2 | 0.4 / 0.5 | 323 / 411 |
| misspelling | 2 | 0.4 / 0.5 | 322 / 356 |
| previous name | 2 | 0.5 / 0.6 | 302 / 368 |
| company number, exact | 1 | 0.1 / 0.1 | 138 / 236 |
| company number, close | 2 or 3 | 0.4 / 0.4 | 285 / 485 |
| company number, part | 2 | 0.3 / 0.3 | 285 / 408 |
| 1 or 2 letters | 2 | 0.8 / 1.4 | 343 / 519 |
| no match | 6 | 2.0 / 2.3 | 776 / 1904 |

- One plain round trip took 117 / 242 ms (40 samples), so distance is most of the full time. These are not the times of the deployed site, which runs next to the database: see below.
- Database execution comes from `EXPLAIN ANALYZE` on the same SQL, run again. Planning adds 0.6 / 1.9 ms.
- Cold: a new connection plus one tiny query took 1,018 ms p50 (10 samples). With the database asleep it took 2,149 and 2,197 ms (2 samples).
- With 20 searches per kind, p95 is the second-slowest one, so it is rough. The internet line was unstable: two earlier attempts failed and were discarded.

### The live site

Measured on 28 December 2026 at 22:51 IST from one computer in India: 25 different requests of each kind, one at a time, over an open connection, after 5 warm-up requests. Full time in milliseconds, including the trip to the site and back. No request failed.

| Request | Samples | p50 | p95 | Slowest |
|---|---|---|---|---|
| exact name | 25 | 163 | 178 | 200 |
| misspelled name | 25 | 158 | 168 | 187 |
| previous name | 25 | 154 | 173 | 175 |
| company number, exact | 25 | 158 | 170 | 189 |
| company number, close | 25 | 160 | 205 | 211 |
| name and year | 25 | 159 | 180 | 196 |
| no match | 25 | 152 | 170 | 321 |
| company page | 25 | 169 | 214 | 242 |

- With 25 samples, p95 is the second-slowest one, so it is rough.
- "No match" is as fast as the others here, so it was left as it is.
- **Cold start, 1 sample:** the database had gone to sleep by itself 54 seconds earlier (Neon's own status showed it). The first search took 1.09 seconds on a new connection, the next three 0.31 to 0.39. A second attempt was not counted, because the database was already awake.
- **Connections matter:** a first test run opened a new connection for every search and stopped when one timed out before its request was sent. The test then reused its connections, and all 447 searches were answered. A later run was discarded because this computer's internet connection dropped. We did not find out why the first one timed out, and cannot rule out the hosting.

### Checks on the live site

These show that the live site gives the same answers as the tested code. They do not measure accuracy.

- **447 searches**, taken from every benchmark set (all 90 previous names, about 14 or more from each other set): all gave the same companies, in the same groups, as the local run in `postgres.json`. 116 of them find nothing, there and here. The other 331 returned 846 results, which are 295 different companies, because a company can answer several searches.
- **All 600 companies**, each looked up by its number: name, state, date, status and capital equal `data/companies.csv`.

## Limits

- Typed states are recognised by their full names (every Indian state and territory; the model knows only the 10 in the data), not as `UP` or `gujrat`.
- No real user searches were available. Random typos and transferred spelling changes stand in for them.
- Success means finding the right **name**. A name alone cannot pick one company among several that share it.
- The spelling changes come from Indian words, so English-style brands such as Bluepeak are less well tested.
- The original 78 misspellings also shaped the typo rules, so they are not independent evidence.
- The sound rule was chosen after seeing the first sample. The `confirm_` sets and the second sample in `words.json` were then used to check it.
- The largest word list has 5,000 words. False matches will rise with millions of companies.
- `rules.py` is a model of the rules. The real search is checked against it on a local PostgreSQL with 600 companies, not with a large number of them.

## Credit

The real spellings, written by human annotators, come from the [Dakshina dataset](https://github.com/google-research-datasets/dakshina) by Google Research, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). We sampled, filtered and recombined them. These derived files are under the same licence:

- `words.json`
- `codes.json` (the words taken from the files here)
- in `queries.json`: `real_spellings`, `real_changes_1`, `real_changes_2`, `real_changes_3`, `none_real_word`, `none_real_word_and_trade`, `confirm_real_changes_2`, `confirm_real_changes_3`, `none_confirm_real_word`
