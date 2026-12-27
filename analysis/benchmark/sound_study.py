"""Decision 5: does sound matching help on spellings nobody tuned for, and what false matches does it add?"""
import json
from rules import CODES, HERE, base, close, fold, near, search, sounds_close
from run import answers, score

KINDS = ["none", "ph", "fold", "fold+1", "fold+typos", "dmetaphone", "soundex"]
print("== A. Our companies (percent of searches)")
full = {k: score(answers(sound=k)) for k in KINDS}
sets = [s for s in full["none"] if s.startswith(("typos", "real", "confirm", "none_real", "none_missing", "none_confirm"))]
print(f"{'':26}" + "".join(f"{k:>12}" for k in KINDS))
for s in sets:
    for m in (["wrong"] if s.startswith("none_") else ["first", "wrong"]):
        print(f"{s + ' ' + m:34}" + "".join(f"{full[k][s][m] + (full[k][s]['shared'] + full[k][s]['lower'] if s.startswith('none_') else 0):>11}" for k in KINDS))
print("32 spellings of our brands by human annotators, not recognised:")
real = json.loads((HERE / "queries.json").read_text())["real_spellings"]
real = sorted({(e["q"].split()[0], e["want"].split()[0]) for e in real})
for k in KINDS: print("  ", k, [v for v, w in real if w not in near(v, k)])

print("\n== B. 5,000 Indian words unrelated to our data; no word beginnings; 1,000 searches each")
W, sig = json.loads((HERE / "words.json").read_text()), lambda w: sum(1 << (ord(c) - 97) for c in set(w))


def hits(q, vocab):  # every vocabulary word each method accepts
    fq, L, s, C, r = fold(q), len(q), sig(q), CODES[q], {k: set() for k in KINDS}
    for w, (l, t, f, D) in vocab.items():
        if abs(L - l) <= 2 and (s ^ t).bit_count() <= 4 and close(q, w) is not None:
            for k in KINDS: r[k].add(w)
            continue
        if ("ph" in q or "ph" in w) and sounds_close(q, w, "ph"): r["ph"].add(w)
        if f == fq: r["fold"].add(w)
        if abs(len(f) - len(fq)) <= 2 and (sig(f) ^ sig(fq)).bit_count() <= 4:
            for k in ("fold+1", "fold+typos"):
                if sounds_close(q, w, k): r[k].add(w)
        if {C[1], C[2]} & {D[1], D[2]} - {""}: r["dmetaphone"].add(w)
        if C[0] == D[0]: r["soundex"].add(w)
    r["fold+1 last"] = r["none"] or r["fold+1"]      # sound tried only when plain spelling finds nothing
    return r


KINDS.append("fold+1 last")
for title, tail in (("first sample", ""), ("second sample, to confirm", "2")):
    vocab = {w: (len(w), sig(w), fold(w), CODES[w]) for w in W["vocabulary" + tail]}
    P = [(hits(q, vocab), w) for q, w in W["pairs" + tail][:1000]]; U = [hits(q, vocab) for q in W["unknown" + tail][:1000]]
    print(f"{title:46}" + "".join(f"{k:>12}" for k in KINDS))
    row = lambda t, f: print(f"{t:46}" + "".join(f"{f(k):>12}" for k in KINDS))
    row("right word found, %", lambda k: round(100 * sum(w in h[k] for h, w in P) / len(P), 1))
    row("other words also returned, average", lambda k: round(sum(len(h[k] - {w}) for h, w in P) / len(P), 1))
    row("unknown word returns something, %", lambda k: round(100 * sum(bool(h[k]) for h in U) / len(U), 1))
    row("words returned for an unknown word, average", lambda k: round(sum(len(h[k]) for h in U) / len(U), 1))
