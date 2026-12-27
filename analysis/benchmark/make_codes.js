// Writes codes.json: PostgreSQL's own soundex and dmetaphone code for every word the experiments type or match.
// Usage: node make_codes.js   (needs `pg` and DATABASE_URL pointing at any PostgreSQL that has fuzzystrmatch)
const { Client } = require('pg'), fs = require('fs'), read = f => JSON.parse(fs.readFileSync(`${__dirname}/${f}`));
(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL }); await db.connect();
  const words = new Set([...Object.values(read('words.json')).flat(2), 'private', 'limited', 'india']);
  const rows = fs.readFileSync(`${__dirname}/../../data/companies.csv`, 'utf8').split('\n').slice(1).flatMap(l => l.split(',').slice(1, 3));
  for (const q of [...rows, ...Object.values(read('queries.json')).flat().map(e => e.q)]) {
    const w = q.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
    w.forEach((x, i) => { words.add(x); if (w[i + 1]) words.add(x + w[i + 1]); });
  }
  await db.query('create extension if not exists fuzzystrmatch');
  const r = await db.query('select w, soundex(w) s, dmetaphone(w) a, dmetaphone_alt(w) b from unnest($1::text[]) w order by w', [[...words].filter(Boolean)]);
  fs.writeFileSync(`${__dirname}/codes.json`, JSON.stringify(Object.fromEntries(r.rows.map(x => [x.w, [x.s, x.a, x.b]]))));
  console.log(r.rows.length, 'words'); await db.end();
})();
