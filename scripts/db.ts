// npm run local                       start a throwaway database with the data, until Ctrl+C
// npm run migrate | import | check    on the development database
// Add "-- --production" for production: it shows the changes and asks before making them.
// Options for import: a file path (default data/companies.csv), --allow-removals
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { parseArgs } from 'node:util'
import pg from 'pg'
import { RULES_VERSION } from '../src/search/rules.ts'
import { readerProblems, searchTablesMatch, suppliedDataset } from './dataset-check.ts'
import { importCompanies } from './import.ts'
import { migrate } from './migrate.ts'
import { chooseTarget } from './target.ts'

async function confirmed(question: string) {
  if (!process.stdin.isTTY) return false // never from a script or an AI agent's shell
  const ask = createInterface({ input: process.stdin, output: process.stdout })
  const reply = await ask.question(`${question}\nType "production" to go ahead: `)
  ask.close()
  return reply === 'production'
}

async function main() {
  const { positionals: [command, file], values } = parseArgs({
    allowPositionals: true, options: { production: { type: 'boolean', default: false }, 'allow-removals': { type: 'boolean', default: false } },
  })
  if (command === 'local') {
    const db = await (await import('./temporary-db.ts')).temporaryDatabase()
    console.log(`Temporary database ready.\nDATABASE_URL=${db.appUrl}\nPress Ctrl+C to delete it.`)
    return
  }
  if (!command || !['migrate', 'import', 'check'].includes(command)) throw new Error('Use: local, migrate, import or check. See the top of scripts/db.ts.')

  if (existsSync('.env.local')) process.loadEnvFile('.env.local')
  const { url, host } = chooseTarget(values.production, process.env)
  console.log(`${values.production ? 'PRODUCTION' : 'development'}: ${host.replace(/^(ep-\w+-\w+).*/, '$1...')}`) // enough to recognise it

  if (command === 'migrate') {
    const pending = await migrate(url, { dryRun: true })
    console.log(pending.length ? `Waiting: ${pending.join(', ')}` : 'Nothing to apply.')
    if (!pending.length) return
    if (values.production && !(await confirmed('Apply these to production?'))) throw new Error('Stopped, nothing was changed.')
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
        confirm: async (planned) => { console.table(planned); return !values.production || confirmed('Save these changes to production?') },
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
