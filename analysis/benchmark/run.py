"""Scores a search against queries.json.
  python3 run.py                    score the rule model
  python3 run.py --rules decided    the rules the user has approved
  python3 run.py --save FILE        same, and store the scores and every answer (baseline.json is the first of these)
  python3 run.py --results FILE     score another system: {"set name": [[["company_number", ...], ...groups], ...one per query]}
Scores, as % of the searches in a set. For searches with a right answer:
  first    the top group is exactly the right name (or contains the right company)
  shared   the right one is in the top group, next to a different name
  lower    found, but something else is ranked above it
  wrong    results shown, right one missing         nothing  no results
For "none_" sets the right answer is no results, so only "wrong" counts against the search.
"old_name" is also reported in two parts, because an exact current name rightly comes before an exact old name:
  old_name_unused   nobody has this name today: the company must be in the top group
  old_name_in_use   another company has exactly this name today: "first" means those companies are the whole top
                    group and the wanted company is in the group straight after them"""
import json, sys
from collections import Counter
from rules import DECIDED, HERE, ID, base, clean, search

QUERIES = json.loads((HERE / "queries.json").read_text())


RULES = {"baseline": {}, "decided": DECIDED}


def verdict(e, groups):
    if not groups: return "nothing"
    good = (lambda n: n == e["id"]) if "id" in e else (lambda n: base(n) == e.get("want"))
    top = [good(n) for n in groups[0]]
    if any(top): return "first" if "id" in e or all(top) else "shared"
    return "lower" if any(good(n) for g in groups for n in g) else "wrong"


def current(typed): return {n for n in ID if clean(ID[n]["name"]) == clean(typed)}


def verdict_in_use(e, groups):
    if len(groups) > 1 and set(groups[0]) == current(e["q"]) and e["id"] in groups[1]: return "first"
    v = verdict(e, groups)
    return "lower" if v == "first" else v


def score(answers):
    sets = {name: [verdict(e, a) for e, a in zip(qs, answers[name], strict=True)] for name, qs in QUERIES.items() if name in answers}
    if missing := [k for k in QUERIES if k not in answers]: print("no answers for:", ", ".join(missing))
    old = list(zip(QUERIES["old_name"], answers["old_name"]))
    sets["old_name_unused"] = [verdict(e, a) for e, a in old if not current(e["q"])]
    sets["old_name_in_use"] = [verdict_in_use(e, a) for e, a in old if current(e["q"])]
    out = {}
    for name, verdicts in sets.items():
        qs, c = verdicts, Counter(verdicts)
        out[name] = {"searches": len(qs), **{k: round(100 * c[k] / len(qs), 2) for k in ("first", "shared", "lower", "wrong", "nothing")}}
    return out


def answers(**rules): return {k: [search(e["q"], filters=e.get("filters"), **rules) for e in v] for k, v in QUERIES.items()}


def show(s):
    print(f"{'set':26}{'searches':>9}{'first':>8}{'shared':>8}{'lower':>8}{'wrong':>8}{'nothing':>8}")
    for k, v in s.items(): print(f"{k:26}" + f"{v['searches']:>9}" + "".join(f"{v[c]:>8}" for c in ("first", "shared", "lower", "wrong", "nothing")))


if __name__ == "__main__":
    arg = dict(zip(sys.argv[1::2], sys.argv[2::2]))
    a = json.load(open(arg["--results"])) if "--results" in arg else answers(**RULES[arg.get("--rules", "baseline")])
    s = score(a.get("answers", a)); show(s)
    if "--save" in arg: json.dump({"scores": s, "answers": a}, open(arg["--save"], "w"))
