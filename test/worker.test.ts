// SPDX-License-Identifier: AGPL-3.0-only
/** The site Worker's host handling: www goes to the apex, and only the apex may be indexed. */
import { afterAll, beforeAll, expect, test } from 'bun:test'
import worker from '../worker/index'

// The front page asks GitHub for the newest release; these tests never reach it.
const realFetch = globalThis.fetch
beforeAll(() => {
  globalThis.fetch = (async () =>
    new Response('', { status: 503 })) as unknown as typeof fetch
})
afterAll(() => {
  globalThis.fetch = realFetch
})

const assets = {
  fetch: async () => new Response('<p>page</p>', { status: 200 }),
} as unknown as Fetcher
const get = (url: string) => worker.fetch(new Request(url), { ASSETS: assets })

test('www.hermitbox.dev redirects to the same path on hermitbox.dev', async () => {
  const answer = await get('https://www.hermitbox.dev/agents/?a=1#cursor')
  expect(answer.status).toBe(301)
  expect(answer.headers.get('Location')).toBe(
    'https://hermitbox.dev/agents/?a=1#cursor',
  )
})

test('only hermitbox.dev is open to search engines', async () => {
  expect(
    (await get('https://hermitbox.dev/')).headers.get('X-Robots-Tag'),
  ).toBeNull()
  expect(
    (
      await get('https://hermitbox-site.cloudflare-c49.workers.dev/')
    ).headers.get('X-Robots-Tag'),
  ).toBe('noindex, nofollow')
})

test('the AI Catalog points to a Server Card that says the server is local, over stdio', async () => {
  const catalog = await get('https://hermitbox.dev/.well-known/ai-catalog.json')
  expect(catalog.headers.get('Content-Type')).toBe(
    'application/ai-catalog+json',
  )
  expect(catalog.headers.get('Access-Control-Allow-Origin')).toBe('*')
  const [entry] = (
    (await catalog.json()) as { entries: Record<string, string>[] }
  ).entries
  expect(entry).toEqual({
    identifier: 'urn:air:hermitbox.dev:mcp:hermitbox',
    type: 'application/mcp-server-card+json',
    url: 'https://hermitbox.dev/.well-known/mcp/server-card.json',
  })
  const card = await get(entry?.url ?? '')
  expect(card.headers.get('Content-Type')).toBe(
    'application/mcp-server-card+json',
  )
  const body = (await card.json()) as ReturnType<
    typeof import('../worker/discovery').serverCard
  > & { remotes?: unknown }
  expect(body.name).toBe('dev.hermitbox/hermitbox')
  // GitHub answers 503 here, so the card follows the newest release by name.
  expect(body.version).toBe('latest')
  expect(body.remotes).toBeUndefined()
  expect(body.description.length).toBeLessThanOrEqual(100)
  expect(body._meta['dev.hermitbox/local']).toMatchObject({
    transport: 'stdio',
    command: 'hermitbox',
    args: ['mcp'],
  })
})

test('the Server Card carries the newest release as its version', async () => {
  const { serverCard } = await import('../worker/discovery')
  expect(
    serverCard({
      tag: 'v0.3.2',
      url: 'https://github.com/hermitbox/hermitbox/releases/tag/v0.3.2',
    }).version,
  ).toBe('0.3.2')
})
