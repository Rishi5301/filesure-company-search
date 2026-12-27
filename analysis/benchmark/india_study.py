"""Decision 4: what changes if India is a meaningful word instead of an ending?
ending         India is ignored unless typed
small penalty  a name with India ranks just below the same name without it, when the search did not say India
full word      India must match like any other word"""
from collections import Counter
from rules import ID, ROWS, base, search

KINDS = ["ending", "small penalty", "full word"]
has = {n: "india" in x["names"][0][2] for n, x in ID.items()}
bases = sorted({base(n) for n in ID}); fam = {b: [n for n in ID if base(n) == b] for b in bases}
flat = lambda g: [n for s in g for n in s]
def place(n, groups):  # average position if companies in one group are equally likely
    before = 0
    for g in groups:
        if n in g: return before + (len(g) + 1) / 2
        before += len(g)
show = lambda t, f: print(f"{t:66}" + "".join(f"{f(k)!s:>15}" for k in KINDS))
print(f"{'':66}" + "".join(f"{k:>15}" for k in KINDS))
print("base names:", len(bases), "| with and without India:", sum(len({has[n] for n in v}) == 2 for v in fam.values()), "| only with:", sum(all(has[n] for n in v) for v in fam.values()), "| companies with India:", sum(has.values()))
A = {k: {b: search(b, india=k) for b in bases} for k in KINDS}
show("bare name, e.g. `manthan logistics`: finds every company of that name", lambda k: sum(set(fam[b]) <= set(flat(A[k][b])) for b in bases))
show("  same companies returned as today's rule", lambda k: sum(set(flat(A[k][b])) == set(flat(A["ending"][b])) for b in bases))
show("  whole order changes", lambda k: sum(flat(A[k][b]) != flat(A["ending"][b]) for b in bases))
show("  company shown first changes", lambda k: sum(flat(A[k][b])[0] != flat(A["ending"][b])[0] for b in bases))
show("  first was Active, now is not", lambda k: sum(ID[flat(A["ending"][b])[0]]["status"] == "Active" != ID[flat(A[k][b])[0]]["status"] for b in bases))
show("  companies tied for first, average", lambda k: round(sum(len(A[k][b][0]) for b in bases) / len(bases), 2))
show("  a current name drops below an old-name match", lambda k: sum(any(ID[m] for i, n in enumerate(f) for m in f[i+1:] if base(n) != b and base(m) == b) for b in bases for f in [flat(A[k][b])]))
no, yes = [n for n in ID if not has[n]], [n for n in ID if has[n]]
P = {k: (sum(place(n, A[k][base(n)]) for n in no) / len(no), sum(place(n, A[k][base(n)]) for n in yes) / len(yes)) for k in KINDS}
show("average place: wanted company has no India", lambda k: round(P[k][0], 2))
show("average place: wanted company has India, India not typed", lambda k: round(P[k][1], 2))
gain, loss = (P["ending"][0] - P["small penalty"][0]) * len(no), (P["small penalty"][1] - P["ending"][1]) * len(yes)
print(f"places gained by the first kind {gain:.0f}, lost by the second {loss:.0f} -> penalty wins overall if fewer than {gain / loss:.0%} of people leave India out")
T = {k: {b: search(b + " india", india=k) for b in bases} for k in KINDS}
both = [b for b in bases if any(has[n] for n in fam[b])]; none = [b for b in bases if not any(has[n] for n in fam[b])]
show(f"India typed, {len(both)} names that have it: an India company first", lambda k: sum(has[flat(T[k][b])[0]] and base(flat(T[k][b])[0]) == b for b in both if T[k][b]))
show("  companies of the name without India still shown", lambda k: sum(any(not has[n] and base(n) == b for n in flat(T[k][b])) for b in both if len({has[n] for n in fam[b]}) == 2))
show(f"India typed, {len(none)} names that never have it: nothing found", lambda k: sum(not T[k][b] for b in none))
F = {k: [search(x["name"], india=k) for x in ROWS] for k in KINDS}
show("full registered name typed: company in the first group (of 600)", lambda k: sum(x["company_number"] in g[0] for x, g in zip(ROWS, F[k])))
for b in ("manthan logistics", "lotusfield textiles", "harbourly electricals"):
    for k in KINDS:
        print(f"\n> {b}  [{k}]")
        for g in A[k][b]: print("   " + "\n   ".join(f"{n} {ID[n]['name']}{' | formerly ' + ID[n]['old_name'] if base(n) != b else ''} | {ID[n]['status']} {ID[n]['incorporated']}" for n in g) + "\n   --")
lost = [(b, flat(A["ending"][b])[0], flat(A["small penalty"][b])[0]) for b in bases if ID[flat(A["ending"][b])[0]]["status"] == "Active" != ID[flat(A["small penalty"][b])[0]]["status"]]
print("\nActive company loses first place:", [(b, ID[o]["name"], ID[o]["status"], "->", ID[n]["name"], ID[n]["status"]) for b, o, n in lost][:8])
