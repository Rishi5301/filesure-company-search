"""Hand-written searches with exact expected answers, for the decided rules. Expected companies are picked from the
CSV by exact name, not by the rule model. Writes cases.json, then checks the model. Run: python3 cases.py
expected = groups in order; companies in one group are equally right; [] = no results."""
import json
from rules import DECIDED, HERE, ID, ROWS, search, understand

P, L, I, IL, B, BL, PV = " Private Limited", " Limited", " India Private Limited", " India Limited", " (India) Private Limited", " (India) Limited", " Pvt Ltd"
PLAIN, INDIA = (P, L), (I, IL, B, BL)
def cur(b, *e): return {x["company_number"] for x in ROWS if x["name"] in [b + k for k in e or PLAIN + INDIA]}
def old(b, *e): return {x["company_number"] for x in ROWS if x["old_name"] in [b + k for k in e or (P, L, PV)]}
def word(w, f="name", india=None): return {x["company_number"] for x in ROWS if w in x[f].split() and india in (None, "India" in x[f].replace("(", "").replace(")", "").split())}
def bare(b): return [cur(b, *PLAIN), cur(b, *INDIA)]                  # India not typed: names without it first
def where(s, **f): return {n for n in s if all(ID[n][k].startswith(v) for k, v in f.items())}
def hint(groups, **f): return [where(g, **f) for g in groups] + groups  # fitting companies first, same order inside

CASES = []
def case(group, typed, want, why, facts=None, **filters):
    seen, sets = set(), []
    for s in want:
        if s := set(s) - seen: sets.append(s); seen |= s
    CASES.append((group, typed, sets, why, facts, filters))

ML, HE, VP, RS, IH, BI, EA, N = "Manthan Logistics", "Harbourly Electricals", "Vasundhra Packaging", "Rangoliya Steels", "Indrayani Healthcare", "Bluepeak Infra", "Everline Agro", "U16488TG1997PTC100685"
case("exact", "Sahyadriya Logistics Private Limited", [cur("Sahyadriya Logistics")], "Exact name")
case("exact", "Bluepeak Infra India Private Limited", [cur(BI, I, B), cur(BI, IL, BL) | cur(BI, P)], "Exact name; the other two each miss one typed word")
case("exact", "M/s Manthan Logistics (P) Ltd", [cur(ML, P), cur(ML, I, B), cur(ML, L)], "Exact name")
case("twins", "Manthan Logistics Private Limited", [cur(ML, P), cur(ML, I, B), cur(ML, L)], "Exact name; 5 companies share it")
case("twins", "manthan logistics", bare(ML), "6 equally right, then the one with India")
case("twins", "manthan logistics limited", [cur(ML, L), cur(ML, P), cur(ML, I)], "Exact name first")
case("twins", "manthan logistics india", [cur(ML, *INDIA), cur(ML, *PLAIN)], "India typed: names with India first")
case("twins", "Everline Agro Private Limited", [cur(EA, P), old(EA, P, PV), cur(EA)], "Exact name; 2 share name, state and year")
case("twins", "everline agro", bare(EA) + [old(EA)], "Closest name first, even though both are closed")
case("twins", "vasundhra chemicals", bare("Vasundhra Chemicals"), "5 equally right, all Active")
case("misspelling", "vasundhara chemicals", bare("Vasundhra Chemicals"), "Close spelling: Vasundhra")
case("misspelling", "kaveri trading", bare("Kaveriya Trading"), "Close spelling: Kaveriya")
case("misspelling", "lotus textiles", bare("Lotusfield Textiles"), "Name starts with lotus")
case("misspelling", "orchid steels", bare("Orchidale Steels"), "Name starts with orchid")
case("misspelling", "mantan logistcs pvt ltd", [cur(ML, P), cur(ML, I, B), cur(ML, L)], "Both words close")
case("misspelling", "bluepeak indra", bare(BI), "Read as Infra, not India")
case("misspelling", "harborly electricals", bare(HE) + [old(HE)], "Close spelling: Harbourly; old names after")
case("misspelling", "zefirus infra", bare("Zephyrus Infra"), "Sounds like Zephyrus")
case("word order", "logistics manthan", bare(ML), "Word order ignored")
case("old name", "Everline Foods Pvt Ltd", [old("Everline Foods")], "Formerly this name; nobody has it now")
case("old name", "quillon foods", [old("Quillon Foods")], "Old name; both words must be in one name")
case("old name", "Indrayani Healthcare Private Limited", [cur(IH, P), old(IH, P, PV), cur(IH)], "Exact current, then exact old")
case("old name", "sahyadria software", [old("Sahyadriya Software")], "Close spelling of an old name")
case("current and old", "Harbourly Electricals Private Limited", [cur(HE, P), old(HE, P, PV), cur(HE, I, B), cur(HE, L), cur(HE, IL, BL), old(HE, L)], "Exact current, exact old, then other endings")
case("current and old", "harbourly electricals", bare(HE) + [old(HE)], "Current names, then old names")
case("current and old", "Vasundhra Packaging Private Limited", [cur(VP, P), old(VP, P, PV), cur(VP, I, B), cur(VP)], "Exact current, exact old, then other endings")
case("current and old", "Rangoliya Steels Private Limited", [old(RS, P, PV), cur(RS)], "Exact old names beat a similar current name")
case("company number", N, [[N]], "Exact company number")
case("company number", "cin: u16488 tg1997 ptc100685", [[N]], "Label, case and spaces ignored")
case("company number", "CIN 100685", [[N]], "Label ignored; part of a number")
case("company number", "Company No. TG1997", [[m for m in ID if "TG1997" in m]], "Label ignored; part of a number")
case("company number", "U16488TG1997PTC10O658", [[N]], "Possible match: 2 characters differ")
case("company number", "U16488TG1997PTC999999", [], "No exact match, nothing close")
case("company number", "2012", [], "Too short for a company number")
case("split or joined", "blue peak infra", bare(BI), "Spacing ignored")
case("split or joined", "manthanlogistics", bare(ML), "Spacing ignored")
case("brand only", "kaveriya", [word("Kaveriya", india=False), word("Kaveriya"), word("Kaveriya", "old_name")], "Part of the name")
case("brand only", "infra", [word("Infra", india=False), word("Infra"), word("Infra", "old_name")], "Must not bring in India")
case("brand only", "manthan india", [word("Manthan", india=True), word("Manthan"), word("Manthan", "old_name")], "India typed: names with India first")
case("no match", "pvt ltd", [], "Only a legal ending")
case("no match", "kaveriya agro", [], "Both words exist, never together")
case("no match", "reliance steels", [], "reliance is not recognised")
case("no match", "asdfgh", [], "Nothing recognised")
case("filters", "manthan logistics", [where(cur(ML), state="Kerala")], "Only Kerala shown", state="Kerala")
case("filters", "bluepeak infra", [], "3 matches hidden by the filter", state="Kerala")
F = lambda states=(), years=(), unused=(): {"states": list(states), "years": list(years), "unused": list(unused)}
case("year or state", "manthan logistics 2012", hint(bare(ML), incorporated="2012"), "Incorporated in 2012 first", F(years=["2012"]))
case("year or state", "manthan logistics kerala", hint(bare(ML), state="Kerala"), "Kerala first", F(["Kerala"]))
case("year or state", "Manthan Logistics Pvt Ltd, Telangana 1997", [[N], where(cur(ML, P), state="Telangana"), cur(ML, P), cur(ML, I, B), cur(ML, L)], "Both facts fit, then one, then none", F(["Telangana"], ["1997"]))
case("year or state", "manthan logistics gujarat", bare(ML), "None is in Gujarat: say so, show all 7", F(["Gujarat"]))
case("year or state", "manthan logistics 2015", bare(ML), "None from 2015: say so, show all 7", F(years=["2015"]))
case("year or state", "bluepeak infra west bengal", hint(bare(BI), state="West Bengal"), "West Bengal read as one state", F(["West Bengal"]))
case("year or state", "westbrooke steels west bengal", hint(bare("Westbrooke Steels"), state="West Bengal"), "West inside Westbrooke is not a state", F(["West Bengal"]))
case("year or state", "west steels", bare("Westbrooke Steels"), "West alone is the start of a name", F())
case("year or state", "vasundhara chemicals tamil nadu", hint(bare("Vasundhra Chemicals"), state="Tamil Nadu"), "Misspelt name plus a state", F(["Tamil Nadu"]))
case("year or state", "harbourly electricals kerala", hint(bare(HE) + [old(HE)], state="Kerala"), "The Kerala company matches by OLD name, yet comes above current names", F(["Kerala"]))
case("year or state", "manthan 2023", hint([word("Manthan", india=False), word("Manthan"), word("Manthan", "old_name")], incorporated="2023"), "Two companies formerly called Manthan fit the year; no current one does", F(years=["2023"]))
case("year or state", "manthan logistics 100685", bare(ML), "Number part not used", F(unused=["100685"]))
case("year or state", f"manthan logistics {N}", [[N]], "A complete number we hold wins")
case("year or state", "reliance 2012", [], "Name not recognised", F(years=["2012"]))
case("year or state", "manthan logistics gujarat", [where(cur(ML), state="Kerala")], "Filter wins; say the typed state differs", F(["Gujarat"]), state="Kerala")
case("year or state", "manthan logistics kerala", [where(cur(ML), state="Rajasthan", name=ML + P), where(cur(ML), state="Rajasthan")], "Filter wins; say the typed state differs", F(["Kerala"]), state="Rajasthan")

if __name__ == "__main__":
    out, bad = [], 0
    for group, typed, sets, why, facts, filters in CASES:
        got = search(typed, filters=filters, **DECIDED)
        u = understand(typed); u.pop("name")
        if [set(g) for g in got] != sets or facts not in (None, u): bad += 1; print("DIFFERS", typed, filters, "\n  want", sets, facts, "\n  got ", got, u)
        out.append({"group": group, "typed": typed, "filters": filters, "expected": [sorted(s) for s in sets], "facts": facts, "why": why})
    (HERE / "cases.json").write_text(json.dumps(out, indent=1))
    print(len(CASES), "cases,", bad, "differ from the rule model")
