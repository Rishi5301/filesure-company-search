/** Development unless production is asked for by name. Refuses if the two addresses are the same database. */
export function chooseTarget(production: boolean, env: Record<string, string | undefined>) {
  const name = production ? 'PRODUCTION_DIRECT_URL' : 'DEVELOPMENT_DIRECT_URL'
  const url = env[name]
  if (!url) throw new Error(`${name} is not set. See .env.example.`)
  const host = new URL(url).hostname
  if (host.includes('-pooler')) throw new Error(`${name} must be the direct address, not the pooled one.`)
  const other = env[production ? 'DEVELOPMENT_DIRECT_URL' : 'PRODUCTION_DIRECT_URL']
  if (other && new URL(other).hostname === host) throw new Error('Development and production point to the same database.')
  return { url, host }
}
