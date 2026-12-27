"""Builds the frozen benchmark: queries.json (searches on our data) and words.json (sound study).
Usage: python3 make_queries.py <folder with the Dakshina lexicon .tsv files>. Fixed seed, so the output never changes.

Real spellings come from the Dakshina dataset (Google Research, CC BY-SA 4.0,
https://github.com/google-research-datasets/dakshina): Indian words as human annotators wrote them in English
letters. words.json, codes.json and the "real_*", "confirm_*" and "*real_word*" sets in queries.json are derived from it, under
the same licence."""
import json, random, sys
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from rules import HERE, ID, ROWS, WORDS, base, search

rng, SRC, LANGS = random.Random(20261227), sys.argv[1], "hi gu mr ta te kn ml bn".split()


def lexicon(part):  # native word -> spellings with counts
    d = defaultdict(Counter)
    for l in LANGS:
        for r in open(f"{SRC}/{l}.translit.sampled.{part}.tsv", encoding="utf8"):
            native, roman, n = r.rstrip("\n").split("\t")
            if roman.isascii() and roman.isalpha() and len(roman) >= 4: d[l, native][roman.lower()] += int(n)
    return d


test, train, dev = lexicon("test"), lexicon("train"), lexicon("dev")
usual = lambda c: min(c, key=lambda w: (-c[w], w))
bases = sorted({base(n) for n in ID})
brands = sorted({b.split()[0] for b in bases}); trades = sorted({b.split()[1] for b in bases})

# --- sound study on words unrelated to our data
pairs = [(v, usual(c)) for c in test.values() for v in c if v != usual(c)]
registered = {usual(c) for c in test.values()}
pairs = sorted({p for p in pairs if p[0] not in registered})
sample = rng.sample(pairs, 3000); known = {w for _, w in sample}
vocab = sorted(known | set(rng.sample(sorted(registered - known), max(0, 5000 - len(known)))))
every = {w for c in test.values() for w in c}
unknown = rng.sample(sorted({usual(c) for c in train.values()} - every), 3000)
json.dump({"pairs": sample, "vocabulary": vocab, "unknown": unknown}, open(HERE / "words.json", "w"))
print("human spelling pairs in the test split:", len(pairs), "| f/ph differs:", sum(("ph" in a or "ph" in b) and a.replace("ph", "f") == b.replace("ph", "f") or a.count("ph") != b.count("ph") and a.count("f") != b.count("f") for a, b in pairs))

# --- searches on our data
Q = {}
AZ = "abcdefghijklmnopqrstuvwxyz"
def slip(s, letters):
    while True:
        i, c = rng.randrange(len(s)), rng.choice(letters)
        if " " in s[i:i+2]: continue
        o = rng.choice([s[:i] + s[i+1:], s[:i] + c + s[i:], s[:i] + c + s[i+1:], s[:i] + s[i+1:i+2] + s[i] + s[i+2:]])
        if o != s: return o
def slips(s, n, letters=AZ):
    for _ in range(n): s = slip(s, letters)
    return s
Q["exact_name"] = [{"q": x["name"], "id": x["company_number"]} for x in ROWS]
Q["old_name"] = [{"q": x["old_name"], "id": x["company_number"]} for x in ROWS if x["old_name"]]
Q["typos_1"] = [{"q": slips(b, 1), "want": b} for b in bases]
Q["typos_2"] = [{"q": slips(b, 2), "want": b} for b in bases]
# our own brands as the annotators spelled them
real = sorted({(v, w) for d in (test, train, dev) for c in d.values() for w in set(brands) & set(c) for v in c if v != w})
Q["real_spellings"] = [{"q": f"{v} {b.split()[1]}", "want": b} for v, w in real for b in bases if b.split()[0] == w][:]
# the same kinds of spelling change, applied to every brand as often as people make them
change = Counter()
for v, w in pairs:
    for op, i, j, k, l in SequenceMatcher(None, w, v, False).get_opcodes():
        if op != "equal": change[(w[i-1:i], w[i:j], v[k:l], w[j:j+1])] += 1
def respell(w):
    o = [(i, a, m, r, n) for (a, m, r, z), n in change.items() for i in range(len(w)) if w[i:].startswith(a + m + z) and (a or i == 0) and (z or i + len(a + m) == len(w))]
    i, a, m, r, _ = rng.choices(o, [x[4] for x in o])[0]
    return w[:i] + a + r + w[i+len(a+m):]
for n in (1, 2, 3):
    Q[f"real_changes_{n}"] = []
    for b in bases:
        w, t = b.split(); s = w
        while s == w:
            for _ in range(n): s = respell(s)
        Q[f"real_changes_{n}"].append({"q": f"{s} {t}", "want": b})
# searches that should find nothing
people = sorted({usual(c) for c in train.values()} - {v for v, _ in real} - set(brands) - set(trades))
Q["none_real_word"] = [{"q": w} for w in rng.sample(people, 3000)]
Q["none_real_word_and_trade"] = [{"q": f"{w} {rng.choice(trades)}"} for w in rng.sample(people, 3000)]
named = {" ".join(b) for x in ROWS for _, b, _ in x["names"]}
Q["none_missing_pair"] = [{"q": f"{b} {t}"} for b in brands for t in trades if f"{b} {t}" not in named]
# company numbers
AN = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
for n in (1, 2, 3): Q[f"number_{n}_mistakes"] = [{"q": slips(m, n, AN), "id": m} for m in ID]
def made_up():
    x = rng.choice(ROWS)
    return f"U{rng.randrange(10**5):05}{x['company_number'][6:8]}{rng.randrange(1985, 2025)}{rng.choice(['PTC', 'PLC'])}{rng.randrange(10**6):06}"
Q["none_number_made_up"] = [{"q": s} for s in (made_up() for _ in range(3000)) if s not in ID]
# second, separate sample (dev split) to confirm whatever the first one suggests
pairs2 = sorted({(v, usual(c)) for c in dev.values() for v in c if v != usual(c)} - set(pairs))
reg2 = {usual(c) for c in dev.values()}; pairs2 = [p for p in pairs2 if p[0] not in reg2]
sample2 = rng.sample(pairs2, 1000); known2 = {w for _, w in sample2}
W = json.loads((HERE / "words.json").read_text())
W |= {"pairs2": sample2, "vocabulary2": sorted(known2 | set(rng.sample(sorted(reg2 - known2), 5000 - len(known2)))),
      "unknown2": rng.sample(sorted({usual(c) for c in train.values()} - {w for c in dev.values() for w in c} - set(unknown)), 1000)}
json.dump(W, open(HERE / "words.json", "w"))
for n in (2, 3):
    Q[f"confirm_real_changes_{n}"] = []
    for b in bases:
        w, t = b.split(); s = w
        while s == w:
            for _ in range(n): s = respell(s)
        Q[f"confirm_real_changes_{n}"].append({"q": f"{s} {t}", "want": b})
seen = {e["q"].split()[0] for k in Q if k.startswith("none_real") for e in Q[k]}
Q["none_confirm_real_word"] = [{"q": w} for w in rng.sample(sorted(set(people) - seen), 3000)]
# a name typed with an extra fact (no randomness)
fam = defaultdict(list)
for n in ID: fam[base(n)].append(n)
shared = [n for n in ID if len(fam[base(n)]) > 1]
matching = {b: {n for g in search(b) for n in g} for b in bases}
elsewhere = {b: next((s for s in sorted({x["state"] for x in ROWS}) if s not in {ID[n]["state"] for n in matching[b]}), None) for b in bases}
Q["name_and_year"] = [{"q": f"{base(n)} {ID[n]['incorporated'][:4]}", "id": n} for n in shared]
Q["name_and_state"] = [{"q": f"{base(n)} {ID[n]['state']}", "id": n} for n in shared]
Q["name_and_state_none_fits"] = [{"q": f"{b} {s}", "want": b} for b, s in elsewhere.items() if s]
Q["name_and_other_number"] = [{"q": f"{b} 123456", "want": b} for b in bases]
Q["label_and_number"] = [{"q": f"CIN {n[-6:]}", "id": n} for n in ID]
Q["state_filter_conflict"] = [{"q": f"{base(n)} {s}", "id": n, "filters": {"state": ID[n]["state"]}} for n in shared for s in [elsewhere[base(n)]] if s]
json.dump(Q, open(HERE / "queries.json", "w"), indent=0)
print({k: len(v) for k, v in Q.items()}); print("real spellings used:", real)
print("examples:", {k: [e["q"] for e in Q[k][5:9]] for k in Q if k.startswith(("real_ch", "none_"))})
