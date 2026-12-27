"""Expected answers come from exact text in the CSV (want lists). A tiny model of the proposed rules must reproduce them.
Writes search-cases.json. Run: python3 -I ranking_check.py"""
import csv, json, re, random
from collections import Counter
R=list(csv.DictReader(open('../../../data/companies.csv',newline='')))
ID={x['company_number']:x for x in R}
END={'private','limited','india'}; SHORT={'pvt':'private','p':'private','ltd':'limited'}
def clean(s):
    s=re.sub(r'^\s*(m/s\.?|messrs\.?)\s+','',s.lower())
    return [SHORT.get(w,w) for w in re.sub(r'[^a-z0-9]+',' ',s).split()]
def split(ws): return [w for w in ws if w not in END],{w for w in ws if w in END}
for x in R: x['N']=[(o,)+split(clean(n)) for o,n in((0,x['name']),(1,x['old_name'])) if n]
WORDS={w for x in R for _,b,_ in x['N'] for w in b}
def dist(a,b):
    d=[[i+j if i*j==0 else 0 for j in range(len(b)+1)] for i in range(len(a)+1)]
    for i in range(1,len(a)+1):
        for j in range(1,len(b)+1):
            d[i][j]=min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!=b[j-1]))
            if i>1 and j>1 and a[i-1]==b[j-2] and a[i-2]==b[j-1]: d[i][j]=min(d[i][j],d[i-2][j-2]+1)
    return d[-1][-1]
lim=lambda w:1 if len(w)<=5 else 2
def near(q,ws):   # {word: mistakes}; a word beginning (3+ letters) counts as 1
    r={}
    for w in ws:
        k=dist(q,w) if abs(len(q)-len(w))<=2 else 9
        if k<=min(lim(q),lim(w)): r[w]=k
        elif len(q)>=3 and w.startswith(q): r[w]=1
    return r
def readings(q):  # typed words, plus neighbours joined ("blue peak"), plus one word split ("manthanlogistics")
    yield q,0
    for i in range(len(q)-1): yield q[:i]+[q[i]+q[i+1]]+q[i+2:],1
    for i,w in enumerate(q):
        for k in range(3,len(w)-2):
            if w[:k] in WORDS and w[k:] in WORDS: yield q[:i]+[w[:k],w[k:]]+q[i+1:],1
def number(q):
    s=re.sub(r'[^A-Z0-9]','',q.upper()); full=re.search(r'U\d{5}[A-Z]{2}\d{4}P[TL]C\d{6}',s)
    if full and full[0] in ID: return [[full[0]]]
    if not re.search(r'\d',s): return None
    if 19<=len(s)<=23:   # equally close numbers stay together, never silently ordered
        d={n:dist(s,n) for n in ID}; return [g for k in(1,2) if (g:=[n for n in d if d[n]==k])]
    if len(s)<5: return []
    a=[n for n in ID if n.startswith(s)]; b=[n for n in ID if s in n and n not in a]
    return [g for g in(a,b) if g]
def search(q,**f):
    ok=lambda n:all(ID[n][k]==v for k,v in f.items())
    g=number(q)
    if g is None:
        best={}; base,end=split(clean(q))
        for w in list(base):
            if not near(w,WORDS) and (e:=near(w,END)): base.remove(w); end.add(min(e,key=e.get))
        if not base: return []
        for words,joined in readings(base):
            m=[near(w,WORDS) for w in words]
            if not all(m): continue
            for x in R:
                for old,b,e in x['N']:
                    if len(words)>len(b): continue
                    cost=0; left=list(b)
                    for c in m:
                        h=[w for w in left if w in c]
                        if not h: break
                        w=min(h,key=c.get); cost+=c[w]; left.remove(w)
                    else:
                        cost+=joined; fit=0 if not end or e==end else 1 if end<=e else 2
                        level=3 if cost else 2 if left else 0 if end and e==end else 1
                        k=(level,old,len(left),cost,fit); n=x['company_number']
                        best[n]=min(best.get(n,(9,)),k)
        g=[[n for n in best if best[n]==k] for k in sorted(set(best.values()))]
    g=[[n for n in s if ok(n)] for s in g]
    # inside a tie: Active first, then newest, then number
    return [sorted(sorted(s),key=lambda n:(ID[n]['status']!='Active',-int(ID[n]['incorporated'].replace('-','')))) for s in g if s]
# ---- expected answers, straight from CSV text
P,L,I,IL,B,BL=' Private Limited',' Limited',' India Private Limited',' India Limited',' (India) Private Limited',' (India) Limited'
def cur(b,*e): return {x['company_number'] for x in R if x['name'] in [b+k for k in e or(P,L,I,IL,B,BL)]}
def old(b,*e): return {x['company_number'] for x in R if x['old_name'] in [b+k for k in e or(P,L,' Pvt Ltd')]}
def word(w,f='name',ind=None): return {x['company_number'] for x in R if w in x[f].split() and (ind is None or ('India' in x[f])==ind)}
PV=' Pvt Ltd'; C=[]
def case(group,typed,want,reason,note='',**filters):
    sets=[];seen=set()
    for s in want:
        s=set(s)-seen; seen|=s
        if s: sets.append(s)
    C.append((group,typed,sets,reason,note,filters))
ML,HE='Manthan Logistics','Harbourly Electricals'
case('exact','Sahyadriya Logistics Private Limited',[cur('Sahyadriya Logistics',P),cur('Sahyadriya Logistics')],'Exact name')
case('exact','Bluepeak Infra India Private Limited',[cur('Bluepeak Infra',I,B),cur('Bluepeak Infra')],'Exact name; the rest: same name, different ending')
case('exact','INDRAYANI TEXTILES INDIA PVT. LTD.',[cur('Indrayani Textiles',I,B),cur('Indrayani Textiles')],'Exact name','capitals, dots, Pvt and brackets ignored')
case('exact','M/s Manthan Logistics (P) Ltd',[cur(ML,P),cur(ML,I,B),cur(ML)],'Exact name','M/s and (P) are common on Indian invoices')
case('twins','Manthan Logistics Private Limited',[cur(ML,P),cur(ML,I,B),cur(ML)],'Exact name; 5 companies share it')
case('twins','manthan logistics',[cur(ML)],'Same name; 7 equally right','no ending typed, so endings cannot decide')
case('twins','manthan logistics limited',[cur(ML,L),cur(ML)],'Exact name first')
case('twins','manthan logistics india',[cur(ML,I,IL,B,BL),cur(ML)],'Name includes India')
case('twins','Everline Agro Private Limited',[cur('Everline Agro',P),old('Everline Agro',P,PV),cur('Everline Agro')],'Exact name; 2 share name, state and year')
case('twins','vasundhra chemicals',[cur('Vasundhra Chemicals')],'Same name; 5 equally right, all Active')
case('misspelling','vasundhara chemicals',[cur('Vasundhra Chemicals')],'Close spelling: Vasundhra')
case('misspelling','kaveri trading',[cur('Kaveriya Trading')],'Close spelling: Kaveriya')
case('misspelling','lotus textiles',[cur('Lotusfield Textiles')],'Name starts with lotus')
case('misspelling','orchid steels',[cur('Orchidale Steels')],'Name starts with orchid')
case('misspelling','mantan logistcs pvt ltd',[cur(ML,P),cur(ML,I,B),cur(ML)],'Close spelling: Manthan Logistics','both words wrong')
case('misspelling','bluepeak indra',[cur('Bluepeak Infra')],'Close spelling: Infra','indra is one letter from both Infra and India')
case('misspelling','harborly electricals',[cur(HE),old(HE)],'Close spelling: Harbourly; old names after')
case('misspelling','zefirus infra',[],'No match','KNOWN MISS under recommended rules: three letters away from Zephyrus. See decision 5')
case('word order','logistics manthan',[cur(ML)],'Same words, order ignored')
case('old name','Everline Foods Pvt Ltd',[old('Everline Foods',P,PV)],'Formerly Everline Foods Pvt Ltd','no current company has this name')
case('old name','quillon foods',[old('Quillon Foods')],'Old name matches','must NOT return U91543WB1991PTC100411: Quillon is in its current name, Foods in its old one')
case('old name','Indrayani Healthcare Private Limited',[cur('Indrayani Healthcare',P),old('Indrayani Healthcare',P,PV),cur('Indrayani Healthcare')],'Old name of two companies')
case('old name','sahyadria software',[old('Sahyadriya Software')],'Close spelling of an old name')
case('current and old','Harbourly Electricals Private Limited',[cur(HE,P),old(HE,P,PV),cur(HE,I,B),cur(HE),old(HE)],'Exact name first, then formerly this name')
case('current and old','harbourly electricals',[cur(HE),old(HE)],'Current names, then old names')
case('current and old','Vasundhra Packaging Private Limited',[cur('Vasundhra Packaging',P),old('Vasundhra Packaging',P,PV),cur('Vasundhra Packaging',I,B),cur('Vasundhra Packaging')],'Exact name first, then formerly this name')
case('current and old','Rangoliya Steels Private Limited',[cur('Rangoliya Steels',P),old('Rangoliya Steels',P,PV),cur('Rangoliya Steels'),old('Rangoliya Steels')],'Exact old name of several companies','the case behind decision 1')
n='U16488TG1997PTC100685'
case('company number',n,[[n]],'Exact company number')
case('company number','cin: u16488 tg1997 ptc100685',[[n]],'Exact company number','case, spaces and the label ignored')
case('company number','U16488TG1997PTC10O658',[[n]],'2 characters differ from what you typed','letter O for zero, and the last two digits swapped (a swap counts as one mistake)')
case('company number','100685',[[n]],'Company number contains 100685','last six digits are unique')
case('company number','U16488',[[m for m in ID if m.startswith('U16488')]],'Company number starts with U16488')
case('company number','TG1997',[[m for m in ID if 'TG1997' in m]],'Company number contains TG1997')
case('company number','U16488TG1997PTC999999',[],'No company with this number','must not guess a neighbour')
case('company number','2012',[],'Too short: type at least 5 characters of the number',f"2012 is inside {sum('2012' in m for m in ID)} numbers")
case('split or joined','blue peak infra',[cur('Bluepeak Infra')],'Same letters, different spacing')
case('split or joined','manthanlogistics',[cur(ML)],'Same letters, different spacing')
case('too vague','kaveriya',[word('Kaveriya'),word('Kaveriya','old_name')],'Name contains Kaveriya; add another word')
case('too vague','infra',[word('Infra'),word('Infra','old_name')],'Name contains Infra; add another word','must not bring in India')
case('too vague','manthan india',[word('Manthan',ind=True),word('Manthan'),word('Manthan','old_name')],'Name contains Manthan and India')
case('too vague','pvt ltd',[],'Almost every name ends like this; type the main name')
case('no match','kaveriya agro',[],'No match; offer a search for kaveriya or agro','both words exist, never together')
case('no match','reliance steels',[],'No match; offer a search for steels','reliance is unknown')
case('no match','asdfgh',[],'No match')
case('filters','manthan logistics',[cur(ML)&{m for m in ID if ID[m]['state']=='Kerala'}],'Same name',state='Kerala')
case('filters','bluepeak infra',[],'Hidden by filter: 3 companies match in other states',state='Kerala')
out=[];bad=0
for i,(g,t,sets,reason,note,f) in enumerate(C,1):
    got=search(t,**f); same=[set(s) for s in got]==sets; bad+=not same
    if not same: print('DIFF',t,'\n  want',sets,'\n  got ',got)
    d=dict(id=i,group=g,typed=t,filters=f,expected=[sorted(s) for s in sets],display_order=[m for s in got for m in s],reason=reason,note=note); out.append(d)
    print(f"{i:2} {g:16} {t:42} {[len(s) for s in sets]}  first: {', '.join(sorted(sets[0])[:3]) if sets else '-'} {f or ''}")
print(len(C),'cases,',bad,'differ from the rule model')
json.dump(dict(about='expected = groups in order; companies inside one group are equally right. [] = no results.',cases=out),open('search-cases.json','w'),indent=1)
# ---- facts quoted in the report
for t in('Harbourly Electricals Private Limited','Rangoliya Steels Private Limited','Indrayani Healthcare Private Limited','manthan logistics','quillon foods','U16488','TG1997'):
    print('\n>',t)
    for s in search(t):
        for m in s: x=ID[m]; print('  ',m,x['name'],'| old:',x['old_name'] or '-','|',x['state'],x['incorporated'],x['status'])
        print('   --')
dec1=[x for x in R if x['old_name'] and (s:=clean(x['old_name'])) and (cu:=[y for y in R if y['N'][0][1]==split(s)[0]]) and not any(y['N'][0][2]==split(s)[1] for y in cu)]
print('decision 1: old names whose only current twins have another ending:',len(dec1),'of',sum(bool(x['old_name']) for x in R))
fam=Counter(' '.join(x['N'][0][1]) for x in R); print('base names with 2+ companies:',sum(v>1 for v in fam.values()),'| mixed Active/not:',sum(1 for b,v in fam.items() if v>1 and len({x['status']=='Active' for x in R if ' '.join(x['N'][0][1])==b})==2))
withI={b for b in fam if len({'india' in x['N'][0][2] for x in R if ' '.join(x['N'][0][1])==b})==2}; print('base names existing both with and without India:',len(withI))
print('combos that do not exist now or as old name:',300-len({tuple(b) for x in R for _,b,_ in x['N']}))
random.seed(1); wrong=0
def slip(s):
    i=random.randrange(len(s)); c=random.choice('0123456789ABCDEFGH'); return random.choice([s[:i]+s[i+1:],s[:i]+c+s[i:],s[:i]+c+s[i+1:]])
for m in ID:
    r=search(slip(slip(m))); wrong+= r[:1]!=[[m]] or len(r)!=1
print('company numbers with 2 random slips not returning exactly the right one:',wrong,'of 600')
q=json.load(open('engines/quality.json')); print({k:len(v) for k,v in q.items()})
miss=[e['q'] for e in q['spelling'] if not (r:=search(e['q'])) or {' '.join(ID[m]['N'][0][1]) for m in r[0]}!={e['want']}]; print('likely spellings missed:',miss,'of',len(q['spelling']))
def tg(s): return {('  '+w+' ')[i:i+3] for w in s.split() for i in range(len(w)+1)}
sim=lambda a,b:round(len(tg(a)&tg(b))/len(tg(a)|tg(b)),2)
names={' '.join(b) for x in R for _,b,_ in x['N']}
for t in('zefirus infra','reliance infra','kaveriya agro','zefirus steels','reliance steels','tata foods'): print('whole-name similarity',t,sorted(((sim(t,b),b) for b in names),reverse=True)[:3])
