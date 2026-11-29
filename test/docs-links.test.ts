// SPDX-License-Identifier: AGPL-3.0-only
/** The docs links the site makes: every agent and page points at a page in the docs, and the check
 * that fetches them catches a missing page or fragment. */
import { describe, expect, test } from 'bun:test'
import { brokenLinks } from '../scripts/check-docs-links'
import { agents, docsPages, docsUrl } from '../src/lib/agents'

const answer = (status: number, body = '') =>
  Promise.resolve(new Response(body, { status }))

describe('docs links', () => {
  test('each agent links its own integrations page', () => {
    for (const agent of agents)
      expect(agent.docs).toMatch(
        new RegExp(`^${docsUrl}/integrations/[a-z]+/$`),
      )
    expect(
      Object.values(docsPages).every((url) => url.startsWith(`${docsUrl}/`)),
    ).toBe(true)
  })
  test('a missing page or fragment is reported, a good one is not', async () => {
    const pages: Record<string, Promise<Response>> = {
      [`${docsUrl}/good/`]: answer(200, '<h2 id="here">x</h2>'),
      [`${docsUrl}/gone/`]: answer(404),
    }
    const fetcher = ((url: string) => pages[url] ?? answer(404)) as typeof fetch
    expect(
      await brokenLinks(
        [
          `${docsUrl}/good/`,
          `${docsUrl}/good/#here`,
          `${docsUrl}/good/#missing`,
          `${docsUrl}/gone/`,
        ],
        fetcher,
      ),
    ).toEqual([
      `${docsUrl}/good/#missing has no element with id "missing"`,
      `${docsUrl}/gone/ answers 404`,
    ])
  })
})
