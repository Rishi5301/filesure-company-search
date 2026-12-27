// The same answer the page shows, as JSON: /api/search?q=manthan+logistics+2012&state=&status=
import { database } from '../../../src/search/db.ts'
import { search } from '../../../src/search/search.ts'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  try {
    const filters = { state: params.get('state') || undefined, status: params.get('status') || undefined }
    return Response.json(await search(database(), params.get('q') ?? '', filters))
  } catch (e) {
    console.error('Search failed:', e)
    return Response.json({ error: 'Search is unavailable. Please try again.' }, { status: 503 })
  }
}
