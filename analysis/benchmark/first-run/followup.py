import json
S=''
e=open(S+'experiments.py').read()
exec(open(S+'ranking_check.py').read().split('# ---- expected answers')[0])
exec(e[e.index('def lev('):e.index('random.seed(9)')])
def dl(a,b):  # true edit distance with swaps (obeys the triangle rule)
    A,B=len(a),len(b); INF=A+B; H=[[0]*(B+2) for _ in range(A+2)]; H[0][0]=INF; last={}
    for i in range(A+1): H[i+1][0]=INF; H[i+1][1]=i
    for j in range(B+1): H[0][j+1]=INF; H[1][j+1]=j
    for i in range(1,A+1):
        db=0
        for j in range(1,B+1):
            i1=last.get(b[j-1],0); j1=db; c=1
            if a[i-1]==b[j-1]: c=0; db=j
            H[i+1][j+1]=min(H[i][j]+c,H[i+1][j]+1,H[i][j+1]+1,H[i1][j1]+(i-i1-1)+1+(j-j1-1))
        last[a[i-1]]=i
    return H[-1][-1]
nums=list(ID); close=[(a,b) for i,a in enumerate(nums) for b in nums[:i] if lev(a,b)<=8]

Q=json.load(open(S+'engines/quality.json')); base=lambda m:' '.join(ID[m]['N'][0][1])
pos=Counter()
for x in R:
    if x['old_name']:
        r=search(x['old_name']); g=next(i for i,g in enumerate(r,1) if x['company_number'] in g); pos[g, x['old_name'].replace('Pvt Ltd','Private Limited') in {y['name'] for y in R}]+=1
print('full old name typed: (group, is it also a current name)',dict(pos))
def score(k): return sum(bool(r:=search(q['q'])) and {base(m) for m in r[0]}=={q['want']} for q in Q[k])
near0=near
def near(q,ws):
    f=lambda w:w.replace('ph','f'); r={}
    for w in ws:
        h=near0(q,[w]) or near0(f(q),[f(w)])
        if h: r[w]=min(h.values())
    return r
print('with ph=f:',{k:f"{score(k)}/{len(Q[k])}" for k in('spelling','one_typo','two_typos')},'| nonsense hits',[e['q'] for e in Q['nonsense'] if search(e['q'])],'| pharma',search('pharma'))
none=[f'{p} {q}' for p in {b[0] for x in R for _,b,_ in x['N']} for q in {b[1] for x in R for _,b,_ in x['N']} if (p,q) not in {tuple(b) for x in R for _,b,_ in x['N']}]
print('missing combos returning anything:',sum(bool(search(t)) for t in none),'of',len(none))
