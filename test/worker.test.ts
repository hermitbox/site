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
