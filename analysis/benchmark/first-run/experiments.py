"""Stricter re-run of the misspelling and company-number tests. Run: python3 -I experiments.py"""
import json, random, sys
from collections import Counter
src=open('ranking_check.py').read().split('# ---- expected answers')[0]; exec(src)
Q=json.load(open('engines/quality.json')); base=lambda m:' '.join(ID[m]['N'][0][1])
sec=lambda t:print('\n==',t)
sec('A. names: is the whole top group the intended base name, and are all its companies there?')
for k in('spelling','one_typo','two_typos','split'):
    c=Counter();bad=[]
    for e in Q[k]:
        r=search(e['q']); want={m for m in ID if base(m)==e['want']}
        s='right' if r and set(r[0])==want else 'nothing' if not r else 'in list, not first' if want&{m for g in r for m in g} else 'only wrong names'
        c[s]+=1
        if s!='right': bad.append((e['q'],e['want'],s,sorted({base(m) for m in r[0]})[:3] if r else []))
    print(k,len(Q[k]),dict(c)); print('   ',bad[:60 if k=='spelling' else 14])
pos=Counter()
for e in Q['old_name']:
    m=R[int(e['id'])]['company_number']; r=search(e['q']); pos[next((i for i,g in enumerate(r,1) if m in g),0)]+=1
print('old_name: group in which the right company appears',dict(pos)); print('nonsense returning something',[e['q'] for e in Q['nonsense'] if search(e['q'])])
sec('B. the three failures')
for t in('logistics','infra','packaging'):
    print('zefirus',t,'->',search('zefirus '+t),'| wanted',[(m,ID[m]['name'],ID[m]['state'],ID[m]['incorporated'],ID[m]['status']) for m in ID if base(m)=='zephyrus '+t])
print('mistakes zefirus/zephyrus',dist('zefirus','zephyrus'),'| next nearest',sorted((dist('zefirus',w),w) for w in WORDS)[:4])
sec('C. company numbers')
def lev(a,b,peq={}):   # fast plain edit distance, used only to skip far-away numbers
    p={}
    for i,c in enumerate(a): p[c]=p.get(c,0)|1<<i
    m=len(a); mask=(1<<m)-1; pv,mv,s=mask,0,m
    for c in b:
        eq=p.get(c,0); xv=eq|mv; xh=(((eq&pv)+pv)^pv)|eq; ph=mv|~(xh|pv)&mask; mh=pv&xh
        if ph>>(m-1)&1: s+=1
        if mh>>(m-1)&1: s-=1
        ph=(ph<<1|1)&mask; mh=mh<<1&mask; pv=mh|~(xv|ph)&mask; mv=ph&xv
    return s
random.seed(9)
assert all(lev(a,b)==__import__('functools').reduce(lambda p,ca:[*(q:=[p[0]+1])] and (lambda row:[row.append(min(row[-1]+1,p[j+1]+1,p[j]+(ca!=cb))) for j,cb in enumerate(b)] and row)([p[0]+1]),a,list(range(len(b)+1)))[-1] for a,b in [(''.join(random.choices('AB12',k=9)),''.join(random.choices('AB12',k=8))) for _ in range(300)])
nums=list(ID); far=min(lev(a,b) for i,a in enumerate(nums) for b in nums[:i]); print('fewest plain edits between any two real numbers:',far)
def find(s,pool=nums,cap=2):
    d={n:k for n in pool if lev(s,n)<=2*cap and (k:=dist(s,n))<=cap}
    return d
AL='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
def slip(s):
    while True:
        i=random.randrange(len(s)); c=random.choice(AL)
        o=random.choice([s[:i]+s[i+1:],s[:i]+c+s[i:],s[:i]+c+s[i+1:],s[:i]+s[i+1:i+2]+s[i]+s[i+2:]])
        if o!=s: return o
random.seed(1)
for n in(1,2,3):
    c=Counter()
    for m in nums:
        for _ in range(5):
            s=m
            for _ in range(n): s=slip(s)
            d=find(s); c['only the right one' if set(d)=={m} else 'nothing' if not d else 'right one tied or with others' if m in d else 'wrong one']+=1
    print(n,'mistakes, 3000 tries',dict(c))
def made(): 
    x=random.choice(R)['company_number']; return f"U{random.randrange(10**5):05}{x[6:8]}{random.randrange(1985,2025)}{random.choice(['PTC','PLC'])}{random.randrange(10**6):06}"
f=[s for s in (made() for _ in range(5000)) if s not in ID]; print('made-up valid-looking numbers:',len(f),'| returned something:',sum(bool(find(s)) for s in f))
nb=[m[:-1]+str((int(m[-1])+1)%10) for m in nums]; nb=[s for s in nb if s not in ID]; print('one digit away, valid-looking, not in list:',len(nb),'| returned its neighbour:',sum(bool(find(s)) for s in nb))
a='U16488TG1997PTC100685'; b='U16488TG1997PTC100689'; print('invented twin number: typed ...100687 finds',find('U16488TG1997PTC100687',nums+[b]))
sec('D. examples')
s=lambda t:[len(g) for g in search(t)]; print({t:s(t) for t in('kaveriya','agro','kaveriya agro','steels','reliance steels','lotusfield infra','yashodeep logistics')})
for t in('manthan logistics private limited','kaveriya trading','lotusfield textiles','chandika textiles'):
    print('>',t)
    for g in search(t):
        for m in g: x=ID[m]; print('  ',m,x['name'],x['state'],x['incorporated'],x['status'],x['paid_up_capital_inr'])
        print('   --')
def tg(s): return {('  '+w+' ')[i:i+3] for w in s.split() for i in range(len(w)+1)}
sim=lambda a,b:len(tg(a)&tg(b))/len(tg(a)|tg(b))
NM={' '.join(b) for x in R for _,b,_ in x['N']}; top=lambda t:max((round(sim(t,b),2),b) for b in NM)
br={b.split()[0] for b in NM}; tr={b.split()[1] for b in NM}
none=[f'{p} {q}' for p in sorted(br) for q in sorted(tr) if f'{p} {q}' not in NM]
junk=[e['q'] for e in Q['nonsense']]; junk+= [f'{j} {q}' for j in junk for q in sorted(tr)]
print('zefirus',[top('zefirus '+t) for t in('logistics','infra','packaging')])
for n,l in(('missing combos',none),('nonsense, alone and with each trade',junk)):
    h=[(t,*top(t)) for t in l if top(t)[0]>=.5]; print('did-you-mean at 0.5:',n,len(l),'-> suggested',len(h),h[:6],'| highest',max((*top(t),t) for t in l))
hits=[(j,g) for j in junk if (g:=search(j))]; print('nonsense + trade returning results',len(hits),[h[0] for h in hits][:8])
SW=[('v','w'),('ph','f'),('aa','a'),('ee','i'),('dh','d'),('th','t'),('y','i'),('k','c'),('ks','x'),('oo','u'),('ou','o'),('sh','s'),('i','ee'),('u','oo'),('a','aa')]
tests=sorted({(w.replace(a,b,1),w) for w in br for a,b in SW if a in w}); m3=[(q,w,dist(q,w)) for q,w in tests if set(near(q,WORDS))!={w}]; print('mechanical sound swaps on brands:',len(tests),'| missed or wrong:',m3)
