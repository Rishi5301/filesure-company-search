// A throwaway PostgreSQL on this computer, the same major version as Neon's default (18). Deleted when stopped.
import { mkdtemp, readFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import pg from 'pg'
import { importCompanies } from './import.ts'
import { migrate } from './migrate.ts'

export const CSV = new URL('../data/companies.csv', import.meta.url)

const freePort = () => new Promise<number>((resolve) => {
  const server = createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address() as { port: number }
    server.close(() => resolve(port))
  })
})

export async function temporaryDatabase({ load = true } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'company-search-'))
  const port = await freePort()
  const server = new EmbeddedPostgres({
    databaseDir: dir, port, user: 'owner', password: 'local', persistent: false,
    initdbFlags: ['--encoding=UTF8', '--locale=C'], postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='],
    onLog: () => {}, onError: () => {},
  })
  const url = (user: string) => `postgres://${user}:local@127.0.0.1:${port}/companies`
  // pool.end() does not wait for its connections to close. Stopping the server before they do is an error that ends Node.
  const connectionsClosed = async () => {
    const owner = new pg.Client(url('owner'))
    await owner.connect()
    const others = `select from pg_stat_activity where backend_type = 'client backend' and pid <> pg_backend_pid()`
    for (let i = 0; i < 100 && (await owner.query(others)).rowCount; i++) await new Promise((r) => setTimeout(r, 20)) // 2 seconds at most
    await owner.end()
  }
  const stop = async () => {
    await connectionsClosed().catch(() => {}) // it may not have started
    await server.stop() // also deletes the folder, because persistent is false
  }
  await server.initialise()
  await server.start()
  try {
    await server.createDatabase('companies')
    await migrate(url('owner'))
    const owner = new pg.Client(url('owner'))
    await owner.connect()
    await owner.query(`alter role app_reader password 'local'`) // on Neon you do this once by hand, with a real password
    if (load) await importCompanies(owner, await readFile(CSV, 'utf8'))
    await owner.end()
    return { ownerUrl: url('owner'), appUrl: url('app_reader'), stop }
  } catch (e) {
    await stop()
    throw e
  }
}
