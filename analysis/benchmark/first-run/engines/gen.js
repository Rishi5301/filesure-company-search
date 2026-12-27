// same inputs for every system: real 600 rows + quality queries, 1M generated rows + speed queries
const fs=require('fs');let _a=42;const R=()=>{_a|=0;_a=_a+0x6D2B79F5|0;let t=Math.imul(_a^_a>>>15,1|_a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};const pick=a=>a[Math.floor(R()*a.length)];
const src=fs.readFileSync('../pgbench/load.js','utf8');const A=src.match(/const A='([^']+)'/)[1].split(','),T=src.match(/const T='([^']+)'/)[1].split(',');
const AZ='abcdefghijklmnopqrstuvwxyz';const typo=w=>{for(;;){const i=Math.floor(R()*w.length),c=AZ[Math.floor(R()*26)];if(w[i]===' '||w[i+1]===' ')continue;const o=[w.slice(0,i)+w.slice(i+1),w.slice(0,i)+c+w.slice(i),w.slice(0,i)+c+w.slice(i+1),w.slice(0,i)+(w[i+1]||'')+w[i]+w.slice(i+2)][Math.floor(R()*4)];if(o!==w)return o}};
const norm=s=>s.toLowerCase().replace(/\b(private|pvt|limited|ltd|india)\b|[().]/g,' ').replace(/\s+/g,' ').trim();
const rows=fs.readFileSync('../../../data/companies.csv','utf8').trim().split('\n').slice(1).map((l,i)=>{const r=l.split(',');return{id:String(i),core:norm(r[1]),old_core:norm(r[2])}});
fs.writeFileSync('real.jsonl',rows.map(r=>JSON.stringify(r)).join('\n'));
const cores=[...new Set(rows.map(r=>r.core))],byB=b=>cores.filter(c=>c.startsWith(b+' '));
const H='vasundhara=vasundhra,chandrika=chandika,kaveri=kaveriya,parvati=parvatiya,sahyadri=sahyadriya,nilgiri=nilgirica,rangoli=rangoliya,orchid=orchidale,falcon=falconry,zephyr=zephyrus,zefirus=zephyrus,westbrook=westbrooke,harborly=harbourly,yashdeep=yashodeep,yashodip=yashodeep,udyan=udayan,jaladhara=jaldhara,tarangni=tarangini,arohan=aarohan,devagiri=devgiri,girnaar=girnar,quilon=quillon,mantan=manthan,lotus=lotusfield,everlin=everline,bluepeek=bluepeak'.split(',').map(x=>x.split('='));
const Q={spelling:H.flatMap(([q,b])=>[0,1,2].map(i=>{const c=byB(b)[i*3];return{q:q+' '+c.split(' ')[1],want:c}})),
 one_typo:cores.map(c=>({q:typo(c),want:c})),two_typos:cores.map(c=>({q:typo(typo(c)),want:c})),
 old_name:rows.filter(r=>r.old_core).map(r=>({q:r.old_core,id:r.id})),
 split:[['blue peak','bluepeak'],['lotus field','lotusfield'],['west brooke','westbrooke'],['yasho deep','yashodeep']].flatMap(([q,b])=>byB(b).slice(0,5).map(c=>({q:q+' '+c.split(' ')[1],want:c}))),
 nonsense:'reliance tata infosys wipro zomato google flipkart mahindra adani bajaj amazon asdfgh qwerty xyz test hello company bank motors pharma energy finance cement'.split(' ').map(q=>({q}))};
fs.writeFileSync('quality.json',JSON.stringify(Q));
const B=Array.from({length:200000},(_,i)=>Array.from({length:2+i%3},()=>pick(A)).join(''));const w=fs.createWriteStream('big.jsonl');const S=[];
for(let k=0;k<100;k++){let o='';for(let j=0;j<10000;j++){const core=B[Math.floor(2e5*R()**2.2)]+' '+pick(T);if(R()<.001)S.push(core);o+=JSON.stringify({id:String(k*10000+j),core,old_core:R()<.15?pick(B)+' '+pick(T):''})+'\n'}w.write(o)}
w.end();const s=S.slice(0,900);fs.writeFileSync('speed.json',JSON.stringify({exact:s.slice(0,300).map(c=>({q:c,want:c})),one:s.slice(300,600).map(c=>({q:typo(c),want:c})),two:s.slice(600,900).map(c=>({q:typo(typo(c)),want:c}))}));
for(const k in Q)console.log(k,Q[k].length,Q[k][0]);console.log('speed',s.length);
