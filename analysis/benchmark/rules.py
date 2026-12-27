"""Model of the proposed ranking rules, for experiments only (not the production search).
Switches: sound = how sound-alike spellings are accepted; india = how the word India is treated;
hints = whether a year or state typed with a name moves matching companies up.
The defaults are the rules as first proposed (baseline.json). DECIDED holds what the user has approved since."""
import csv, json, re
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).parent
ROWS = list(csv.DictReader(open(HERE.parent.parent / "data/companies.csv", newline="")))
ID = {x["company_number"]: x for x in ROWS}
DECIDED = {"india": "small penalty", "hints": True, "sound": "fold+1"}
LEGAL = {"private", "limited"}
SHORT = {"pvt": "private", "p": "private", "ltd": "limited"}
CODES = json.loads((HERE / "codes.json").read_text()) if (HERE / "codes.json").exists() else {}


def clean(s):
    s = re.sub(r"^\s*(m/s\.?|messrs\.?)\s+", "", s.lower())
    return [SHORT.get(w, w) for w in re.sub(r"[^a-z0-9]+", " ", s).split()]


def split(words):  # base words, ending words (legal form and India)
    return [w for w in words if w not in LEGAL and w != "india"], {w for w in words if w in LEGAL or w == "india"}


for x in ROWS:
    x["names"] = [(old, *split(clean(n))) for old, n in ((0, x["name"]), (1, x["old_name"])) if n]
WORDS = sorted({w for x in ROWS for _, b, _ in x["names"] for w in b})
base = lambda number: " ".join(ID[number]["names"][0][1])


def dist(a, b):
    """Mistakes between two words: a letter added, missing or changed, or two neighbours swapped."""
    p2, p = None, list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        c = [i]
        for j in range(1, len(b) + 1):
            v = min(p[j] + 1, c[-1] + 1, p[j-1] + (a[i-1] != b[j-1]))
            if i > 1 and j > 1 and a[i-1] == b[j-2] and a[i-2] == b[j-1]: v = min(v, p2[j-2] + 1)
            c.append(v)
        p2, p = p, c
    return p[-1]


limit = lambda w: 1 if len(w) <= 5 else 2


def close(a, b):
    if abs(len(a) - len(b)) > 2: return None
    k = dist(a, b)
    return k if k <= min(limit(a), limit(b)) else None


@lru_cache(None)
def fold(w):
    """Common Indian-English spelling choices, reduced to one form. Written before looking at any test data."""
    for a, b in (("ph", "f"), ("w", "v"), ("ee", "i"), ("oo", "u"), ("y", "i"), ("x", "ks"), ("z", "j"), ("ck", "k"), ("q", "k")):
        w = w.replace(a, b)
    w = re.sub(r"c(?!h)", "k", w)
    w = re.sub(r"(?<=[bdgjkpt])h", "", w).replace("sh", "s")
    return re.sub(r"(.)\1+", r"\1", w)


def sounds_close(a, b, sound):
    if sound == "ph": return close(a.replace("ph", "f"), b.replace("ph", "f")) is not None
    if sound == "fold": return fold(a) == fold(b)
    if sound == "fold+1": return abs(len(fold(a)) - len(fold(b))) <= 1 and dist(fold(a), fold(b)) <= 1
    if sound == "fold+typos": return close(fold(a), fold(b)) is not None
    A, B = CODES[a], CODES[b]                        # [soundex, dmetaphone, dmetaphone_alt] from PostgreSQL
    return A[0] == B[0] if sound == "soundex" else bool({A[1], A[2]} & {B[1], B[2]} - {""})


def match(typed, word, sound="none", beginnings=True):
    """Mistakes needed to read `typed` as `word`, or None."""
    k = close(typed, word)
    if k is None and beginnings and len(typed) >= 3 and word.startswith(typed): k = 1
    if k is None and sound != "none" and sounds_close(typed, word, sound): k = 3   # ranks after every plain typo
    return k


@lru_cache(None)
def near(typed, sound):
    return {w: k for w in WORDS if (k := match(typed, w, sound)) is not None}


def readings(q):  # as typed; neighbours joined ("blue peak"); one word split ("manthanlogistics")
    yield q, 0
    for i in range(len(q) - 1): yield q[:i] + [q[i] + q[i+1]] + q[i+2:], 1
    for i, w in enumerate(q):
        for k in range(3, len(w) - 2):
            if w[:k] in WORDS and w[k:] in WORDS: yield q[:i] + [w[:k], w[k:]] + q[i+1:], 1


def far_apart(a, b):  # cheap lower bound on the distance, to skip the slow check
    return sum(abs(a.count(c) - b.count(c)) for c in set(a + b)) > 4


def held(q):  # a complete company number we have, anywhere in the text
    full = re.search(r"U\d{5}[A-Z]{2}\d{4}P[TL]C\d{6}", re.sub(r"[^A-Z0-9]", "", q.upper()))
    return full[0] if full and full[0] in ID else None


def number(q):
    s = re.sub(r"[^A-Z0-9]", "", q.upper())
    if n := held(q): return [[n]]
    if not re.search(r"\d", s): return None
    if 19 <= len(s) <= 23:  # equally close numbers stay together
        d = {n: dist(s, n) for n in ID if not far_apart(s, n)}
        return [g for k in (1, 2) if (g := [n for n in d if d[n] == k])]
    if len(s) < 5: return []
    a = [n for n in ID if n.startswith(s)]
    return [g for g in (a, [n for n in ID if s in n and n not in a]) if g]


STATES = {s.lower(): s for s in sorted({x["state"] for x in ROWS})}
LABEL = r"\b(cin|company)\s*(no|number)\b|\bcin\b"


def understand(q):
    """Separates the name from extra facts: label, states (whole names only), years, other parts with digits."""
    text = " ".join(re.sub(r"[^a-z0-9]+", " ", re.sub(r"^\s*(m/s\.?|messrs\.?)\s+", "", q.lower())).split())
    text = re.sub(LABEL, " ", text)
    found = re.findall(r"\b(" + "|".join(STATES) + r")\b", text)
    for s in found: text = re.sub(rf"\b{s}\b", " ", text)
    digits = [w for w in text.split() if re.search(r"\d", w)]
    years = [w for w in digits if re.fullmatch(r"(19|20)\d\d", w)]
    return {"name": " ".join(w for w in text.split() if w not in digits), "states": sorted({STATES[s] for s in found}),
            "years": years, "unused": [w for w in digits if w not in years]}


def by_name(q, sound, india):
    """company number -> how well its best name fits; smaller is better."""
    best = {}
    typed, end = split(clean(q))
    for w in list(typed):
        if not near(w, sound) and (e := {t: k for t in ("private", "limited", "india") if (k := close(w, t)) is not None}):
            typed.remove(w); end.add(min(e, key=e.get))
    if not typed: return best
    for words, joined in readings(typed):
        m = [near(w, "none" if joined else sound) for w in words]  # joined-up text must match by letters
        if not all(m): continue
        for x in ROWS:
            for old, b, e in x["names"]:
                if len(words) > len(b): continue
                cost, left = joined, list(b)
                for c in m:
                    hit = [w for w in left if w in c]
                    if not hit: break
                    w = min(hit, key=c.get); cost += c[w]; left.remove(w)
                else:
                    same, extra = bool(end) and e == end, len(left)
                    omitted = "india" in e and "india" not in end
                    if india == "ending": fit = (0 if not end or same else 1 if end <= e else 2,)
                    elif india == "small penalty": fit = (len(end - e), omitted)
                    else:                                   # "full word": India counts like any other word
                        if "india" in end - e: continue
                        extra += omitted; fit = (len(end - e),)
                    level = 3 if cost else 2 if extra else 0 if same else 1
                    key, n = (level, old, extra, cost, *fit), x["company_number"]
                    best[n] = min(best.get(n, (9,)), key)
    return best


def search(q, sound="none", india="ending", hints=False, filters=None):
    """Groups of company numbers, best first. Companies inside one group are equally right."""
    if not hints:
        groups = number(q)
        best = by_name(q, sound, india) if groups is None else {}
    elif n := held(q): groups, best = [[n]], {}
    else:
        groups, best = None, by_name(q, sound, india)        # the full text as a name comes first
        if not best:                                         # then the name alone, with the extra facts as hints
            u = understand(q)
            best = by_name(u["name"], sound, india)
            fits = lambda n: (ID[n]["state"] in u["states"]) + (ID[n]["incorporated"][:4] in u["years"])
            best = {n: (-fits(n), *k) for n, k in best.items()}
            if not best: groups = number(re.sub(LABEL, " ", q.lower())) or []
    if groups is None: groups = [[n for n in best if best[n] == k] for k in sorted(set(best.values()))]
    if filters: groups = [[n for n in g if all(ID[n][k] == v for k, v in filters.items())] for g in groups]
    # equal relevance: Active first, then newest, then company number
    order = lambda n: (ID[n]["status"] != "Active", -int(ID[n]["incorporated"].replace("-", "")), n)
    return [sorted(g, key=order) for g in groups if g]
