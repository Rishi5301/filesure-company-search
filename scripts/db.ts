// npm run local                       start a throwaway database with the data, until Ctrl+C
// npm run migrate | import | check    on the development database
// Add "-- --production" for production: it shows the changes and asks before making them.
// Where nobody can type, --plan "..." names the exact changes that were approved. Any difference stops it. See docs/production-setup.md.
// Options for import: a file path (default data/companies.csv), --allow-removals
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { parseArgs } from 'node:util'
import pg from 'pg'
import { RULES_VERSION } from '../src/search/rules.ts'
import { readerProblems, searchTablesMatch, suppliedDataset } from './dataset-check.ts'
import { importCompanies, type Summary } from './import.ts'
import { migrate } from './migrate.ts'
import { chooseTarget } from './target.ts'

async function typed(question: string) {
  if (!process.stdin.isTTY) return false // a script or an AI agent's shell cannot answer: it needs an approved --plan
  const ask = createInterface({ input: process.stdin, output: process.stdout })
  const reply = await ask.question(`${question}\nType "production" to go ahead: `)
  ask.close()
  return reply === 'production'
}

const inWords = (s: Summary) =>
  `${s.added} added, ${s.updated} updated, ${s.removed} removed, ${s.oldNamesAdded} old names added, ${s.oldNamesRemoved} old names removed`

async function main() {
  const { positionals: [command, file], values } = parseArgs({
    allowPositionals: true, options: { production: { type: 'boolean', default: false }, plan: { type: 'string' }, 'allow-removals': { type: 'boolean', default: false } },
  })
  if (command === 'local') {
    const db = await (await import('./temporary-db.ts')).temporaryDatabase()
    console.log(`Temporary database ready.\nDATABASE_URL=${db.appUrl}\nPress Ctrl+C to delete it.`)
    return
  }
  if (!command || !['migrate', 'import', 'check'].includes(command)) throw new Error('Use: local, migrate, import or check. See the top of scripts/db.ts.')

  if (values.plan !== undefined && command === 'check') throw new Error('--plan is only for migrate and import.')
  /** With --plan, the real plan must be exactly that. Without it, production asks a person. */
  const approved = async (question: string, plan: string) => {
    if (values.plan === undefined) return !values.production || typed(question)
    console.log(`Approved plan: ${values.plan || 'nothing'}\nReal plan:     ${plan || 'nothing'}`)
    return plan === values.plan
  }

  if (existsSync('.env.local')) process.loadEnvFile('.env.local')
  const { url, host } = chooseTarget(values.production, process.env)
  console.log(`${values.production ? 'PRODUCTION' : 'development'}: ${host.replace(/^(ep-\w+-\w+).*/, '$1...')}`) // enough to recognise it

  if (command === 'migrate') {
    const pending = await migrate(url, { dryRun: true })
    console.log(pending.length ? `Waiting: ${pending.join(', ')}` : 'Nothing to apply.')
    if (!pending.length && values.plan === undefined) return
    if (!(await approved('Apply these to production?', pending.join(', ')))) throw new Error('Stopped, no migration was applied.')
    if (!pending.length) return
    console.log(`Applied: ${(await migrate(url)).join(', ')}`)
    return
  }

  const db = new pg.Client({ connectionString: url })
  await db.connect()
  try {
    if (command === 'import') {
      const text = await readFile(file ?? new URL('../data/companies.csv', import.meta.url), 'utf8')
      const summary = await importCompanies(db, text, {
        allowRemovals: values['allow-removals'],
        confirm: async (planned) => { console.table(planned); return approved('Save these changes to production?', inWords(planned)) },
      })
      console.log(`Imported ${summary.companies} companies.`)
    }
    const stale = await searchTablesMatch(db)
    const last = (await db.query('select rules_version from import_log order by id desc limit 1')).rows[0]
    if (last?.rules_version !== RULES_VERSION) stale.push(`loaded with rules version ${last?.rules_version ?? 'none'}, the code has ${RULES_VERSION}`)
    console.log(stale.length ? `Search tables are out of date:\n  ${stale.join('\n  ')}` : 'Search tables match the rules in the code.')
    const facts = file ? [] : await suppliedDataset(db) // only meaningful for the supplied file
    if (facts.length) console.table(facts)
    const reader = await readerProblems(db)
    console.log(reader.length ? `app_reader is not safe to use:\n  ${reader.join('\n  ')}` : 'app_reader can read every table and change none.')
    const users = (await db.query(`select distinct usename from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and usename is not null order by 1`)).rows
    console.log(`Connected right now, besides this command: ${users.map((u) => u.usename).join(', ') || 'nobody'}`)
    if (stale.length || reader.length || facts.some((f) => !f.ok)) process.exitCode = 1
  } finally {
    await db.end()
  }
}

main().catch((e) => { console.error(e.message); process.exitCode = 1 })
