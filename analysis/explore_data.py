"""Measures the patterns in data/companies.csv that affect search and design.
Run: python3 analysis/explore_data.py   (standard library only)"""
import csv, random, re
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

ROWS = list(csv.DictReader(open(Path(__file__).parent.parent / "data/companies.csv", newline="")))
NAME = re.compile(r"^(\w+) (\w+)( India| \(India\))? (Private Limited|Pvt Ltd|Limited)$")


def distance(a, b):
    """Spelling mistakes between two words: insert, delete, replace, or swap neighbours."""
    d = {(i, 0): i for i in range(len(a) + 1)} | {(0, j): j for j in range(len(b) + 1)}
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            d[i, j] = min(d[i-1, j] + 1, d[i, j-1] + 1, d[i-1, j-1] + (a[i-1] != b[j-1]))
            if i > 1 and j > 1 and a[i-1] == b[j-2] and a[i-2] == b[j-1]:
                d[i, j] = min(d[i, j], d[i-2, j-2] + 1)
    return d[len(a), len(b)]


def base(name):  # "Indrayani Textiles (India) Limited" -> "Indrayani Textiles"
    return " ".join(NAME.match(name).groups()[:2])


def title(text): print(f"\n== {text}")


def show(rows):
    for x in rows:
        print("  ", x["company_number"], x["name"], f"[old: {x['old_name']}]" if x["old_name"] else "",
              x["state"], x["incorporated"], x["status"], x["paid_up_capital_inr"], sep=" | ")


by_name, by_base = defaultdict(list), defaultdict(list)
for x in ROWS:
    by_name[x["name"]].append(x)
    by_base[base(x["name"])].append(x)
same = [v for v in by_name.values() if len(v) > 1]
family = [v for v in by_base.values() if len(v) > 1]
brands = sorted({b.split()[0].lower() for b in by_base})
trades = sorted({b.split()[1].lower() for b in by_base})

title("1. How names are built")
assert all(NAME.match(n) for x in ROWS for n in (x["name"], x["old_name"]) if n)
print(len(brands), "brands x", len(trades), "trades,", len(by_base), "combinations used by", len(ROWS), "companies")
print("one-word searches: brand", min(c := Counter(base(x["name"]).split()[0] for x in ROWS).values()), "to", max(c),
      "| trade", min(t := Counter(base(x["name"]).split()[1] for x in ROWS).values()), "to", max(t),
      "| brand + trade at most", max(map(len, by_base.values())))
print("legal endings, current:", Counter(NAME.match(x["name"])[4] for x in ROWS))
print("legal endings, old:", Counter(NAME.match(x["old_name"])[4] for x in ROWS if x["old_name"]))
print("India:", Counter((NAME.match(x["name"])[3] or "none").strip() for x in ROWS))

title("2. What separates companies")
FIELDS = [["state"], ["status"], ["state", "status"], ["year"], ["state", "year"], ["incorporated"], ["paid_up_capital_inr"]]
for x in ROWS: x["year"] = x["incorporated"][:4]
for f in FIELDS:
    ok = lambda gs: sum(len({tuple(x[k] for k in f) for x in g}) == len(g) for g in gs)
    print(f"  {' + '.join(f):22} identical names {ok(same)}/{len(same)}   same base name {ok(family)}/{len(family)}")
print("same name, state and year:")
show(x for g in same for a, b in combinations(g, 2) if (a["state"], a["year"]) == (b["state"], b["year"]) for x in (a, b))
print("Manthan Logistics family:"); show(by_base["Manthan Logistics"])

title("3. Old names")
old = [x for x in ROWS if x["old_name"]]
print(len(old), "have one | same brand as current name:", sum(base(x["old_name"]).split()[0] == base(x["name"]).split()[0] for x in old))
print("exactly another company's current name:", sum(x["old_name"] in by_name for x in old),
      "| same base as a current name:", sum(base(x["old_name"]) in by_base for x in old))
print("current companies sharing the old name's base:", sorted(Counter(len(by_base.get(base(x["old_name"]), [])) for x in old).items()))
shared = {n: c for n, c in Counter(x["old_name"] for x in old).items() if c > 1}
print("old names held by two companies:", shared)

title("4. Spelling")
words = brands + trades
print("closest words:", sorted((distance(a, b), a, b) for a, b in combinations(words + ["india"], 2))[:4])
limit = lambda w: 1 if len(w) <= 5 else 2          # mistakes forgiven
hits = lambda q: [w for w in words if distance(q, w) <= min(limit(q), limit(w))]
TYPED = dict(vasundhara="vasundhra", chandrika="chandika", kaveri="kaveriya", parvati="parvatiya", sahyadri="sahyadriya",
    nilgiri="nilgirica", rangoli="rangoliya", orchid="orchidale", falcon="falconry", zephyr="zephyrus", zefirus="zephyrus",
    westbrook="westbrooke", harborly="harbourly", yashdeep="yashodeep", yashodip="yashodeep", udyan="udayan",
    jaladhara="jaldhara", tarangni="tarangini", arohan="aarohan", devagiri="devgiri", girnaar="girnar", quilon="quillon",
    mantan="manthan", lotus="lotusfield", everlin="everline", bluepeek="bluepeak", helthcare="healthcare",
    chemical="chemicals", agri="agro", textile="textiles")
print("natural spellings found by typo rule:", sum(hits(q) == [w] for q, w in TYPED.items()), "of", len(TYPED),
      "| wrong word:", {q: hits(q) for q, w in TYPED.items() if set(hits(q)) - {w}})
for q, w in TYPED.items():
    if hits(q) != [w]: print(f"   missed: {q} -> {w}, distance {distance(q, w)}, starts the same: {w.startswith(q)}")
random.seed(1)
def typo(w):
    i, c = random.randrange(len(w)), random.choice("abcdefghijklmnopqrstuvwxyz")
    return random.choice([w[:i] + w[i+1:], w[:i] + c + w[i:], w[:i] + c + w[i+1:], w[:i] + w[i+1:i+2] + w[i] + w[i+2:]])
for n in (1, 2, 3):
    trials = [(w, w) for w in words for _ in range(150)]
    for _ in range(n): trials = [(typo(q), w) for q, w in trials]
    right = 0
    for q, w in trials:
        ranked = sorted((distance(q, v), v) for v in words)
        right += ranked[0][1] == w and ranked[1][0] > ranked[0][0]
    print(f"  {n} random typo(s): nearest word is the intended one {right / len(trials):.1%}")
UNRELATED = "reliance tata infosys wipro zomato google flipkart mahindra adani bajaj amazon asdfgh qwerty xyz test hello company bank motors pharma energy finance cement".split()
print("unrelated words wrongly matched:", {q: h for q in UNRELATED if (h := hits(q))}, "of", len(UNRELATED))
print("split words:", {q: [w for w in words if q.replace(" ", "") == w] for q in ("blue peak", "lotus field", "west brooke", "yasho deep")},
      "| 'blue' alone:", hits("blue"), "| 'peak' alone:", hits("peak"))

title("5. Company numbers")
nums = [x["company_number"] for x in ROWS]
print("closest two differ in", min(sum(p != q for p, q in zip(a, b)) for a, b in combinations(nums, 2)), "characters")
print("last 6 digits unique:", len({n[-6:] for n in nums}), "| step between rows:", {int(b[-6:]) - int(a[-6:]) for a, b in zip(nums, nums[1:])})
print("industry code: Software companies have", len({x["company_number"][1:3] for x in ROWS if "Software" in x["name"]}),
      "different 2-digit industry codes across", sum("Software" in x["name"] for x in ROWS), "companies")
print("'2003' appears in", sum("2003" in n for n in nums), "company numbers")

title("6. Filters and display")
cells = Counter((x["state"], x["status"]) for x in ROWS)
print("state + status combinations:", len(cells), "smallest:", min(cells.items(), key=lambda c: c[1]))
print("status:", Counter(x["status"] for x in ROWS))
print("same base name, not all Active:", sum(any(x["status"] != "Active" for x in g) for g in family), "of", len(family))
print("longest name:", max((x["name"] for x in ROWS), key=len), max(len(x["name"]) for x in ROWS))
caps = [int(x["paid_up_capital_inr"]) for x in ROWS]
print("capital:", min(caps), "to", max(caps), "| all whole lakhs:", all(c % 100000 == 0 for c in caps))
