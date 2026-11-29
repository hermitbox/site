// SPDX-License-Identifier: AGPL-3.0-only
/** hermitbox's newest release on the front page: what GitHub's answer must be, and how the Worker
 * fills the built page. */
import { describe, expect, test } from 'bun:test'
import { repoUrl } from '../src/lib/agents'
import { fillRelease, parseRelease, readRelease } from '../worker/release'

const good = {
  tag_name: 'v0.2.1',
  html_url: `${repoUrl}/releases/tag/v0.2.1`,
  draft: false,
  prerelease: false,
}
const built = `<p>Code.<span data-hb-release hidden> The newest release is <a data-hb-release-link href="${repoUrl}/releases/latest">on GitHub</a>.</span></p>`

describe('parseRelease', () => {
  test('keeps a published release of hermitbox/hermitbox', () => {
    expect(parseRelease(good)).toEqual({
      tag: 'v0.2.1',
      url: `${repoUrl}/releases/tag/v0.2.1`,
    })
  })
  test('refuses drafts, prereleases, other tags and other pages', () => {
    for (const value of [
      null,
      'v0.2.1',
      { ...good, draft: true },
      { ...good, prerelease: true },
      { ...good, draft: undefined },
      { ...good, tag_name: 'latest' },
      { ...good, tag_name: '0.2.1' },
      { ...good, html_url: 'https://example.com/releases/tag/v0.2.1' },
    ])
      expect(parseRelease(value)).toBeUndefined()
  })
})

test('readRelease answers nothing when GitHub fails or refuses', async () => {
  const refuse = (async () =>
    new Response('rate limited', { status: 403 })) as unknown as typeof fetch
  const fail = (async () => {
    throw new Error('offline')
  }) as unknown as typeof fetch
  const answer = (async () => Response.json(good)) as unknown as typeof fetch
  expect(await readRelease(refuse)).toBeUndefined()
  expect(await readRelease(fail)).toBeUndefined()
  expect(await readRelease(answer)).toEqual(parseRelease(good))
})

describe('fillRelease', () => {
  test('without a release the page stays as built, naming no version', async () => {
    expect(await fillRelease(new Response(built), undefined).text()).toBe(built)
  })
  test('a release shows its tag, linked to its page', async () => {
    const html = await fillRelease(
      new Response(built),
      parseRelease(good),
    ).text()
    expect(html).toContain(
      `<span data-hb-release> The newest release is <a data-hb-release-link href="${repoUrl}/releases/tag/v0.2.1">v0.2.1</a>.</span>`,
    )
  })
})
