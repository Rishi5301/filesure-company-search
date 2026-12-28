// Before the tests: the built app twice, once on a temporary database and once with no database to reach.
// DATABASE_URL is always set here, so .env.local is never used and Neon is never touched.
import { type ChildProcess, spawn } from 'node:child_process'
import { once } from 'node:events'
import { temporaryDatabase } from '../../scripts/temporary-db.ts'

async function start(databaseUrl: string) {
  const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '0'], {
    env: { ...process.env, DATABASE_URL: databaseUrl }, stdio: ['ignore', 'pipe', 'ignore'],
  })
  const address = await new Promise<string>((ready, failed) => {
    let output = ''
    app.stdout.on('data', (text) => {
      output += text
      const local = /http:\/\/127\.0\.0\.1:\d+/.exec(output)
      if (local && output.includes('Ready')) ready(local[0])
    })
    app.once('exit', () => failed(new Error(`The app did not start. Is there a build?\n${output}`)))
  })
  return { app, address }
}

export default async function servers() {
  const db = await temporaryDatabase()
  const apps: ChildProcess[] = []
  const stop = async () => {
    for (const app of apps) if (app.kill()) await once(app, 'exit')
    await db.stop()
  }
  try {
    for (const [name, url] of [['APP', db.appUrl], ['APP_WITHOUT_DATABASE', 'postgres://nobody@127.0.0.1:1/none']] as const) {
      const { app, address } = await start(url)
      apps.push(app)
      process.env[name] = address // the tests can read these
    }
    process.env.OWNER_URL = db.ownerUrl
  } catch (e) {
    await stop()
    throw e
  }
  return stop
}
