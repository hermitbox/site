// SPDX-License-Identifier: AGPL-3.0-only
/** Fills the built front page with hermitbox's newest release, read from GitHub's releases API at
 * request time. With no usable answer the page keeps its built state, which names no version. Not
 * for Hermitbox Desktop's version, which comes from dl.hbx.sh (worker/download.ts). */
import { repoUrl } from '../src/lib/agents'

export const releaseApi =
  'https://api.github.com/repos/hermitbox/hermitbox/releases/latest'
/** How long an answer is reused before GitHub is asked again. */
export const releaseSeconds = 300
/** How long the front page waits for GitHub, headers and body together, before it is served
 * without the release line. */
export const releaseDeadlineMs = 1500

export type Release = { tag: string; url: string }

/** Reads `releases/latest`. Anything but a published, non-draft release tagged like `v1.2.3`, with
 * its page in hermitbox/hermitbox's releases, is `undefined`. */
export function parseRelease(value: unknown): Release | undefined {
  if (!value || typeof value !== 'object') return undefined
  const { tag_name, html_url, draft, prerelease } = value as Record<
    string,
    unknown
  >
  if (draft !== false || prerelease !== false) return undefined
  if (
    typeof tag_name !== 'string' ||
    !/^v\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(tag_name)
  )
    return undefined
  const url = `${repoUrl}/releases/tag/${tag_name}`
  return html_url === url ? { tag: tag_name, url } : undefined
}

export async function readRelease(
  fetcher: typeof fetch = fetch,
): Promise<Release | undefined> {
  try {
    const answer = await fetcher(releaseApi, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'hermitbox.dev',
      },
      cf: { cacheTtl: releaseSeconds, cacheEverything: true },
      signal: AbortSignal.timeout(releaseDeadlineMs),
    })
    return answer.ok ? parseRelease(await answer.json()) : undefined
  } catch {
    return undefined
  }
}

export function fillRelease(page: Response, release: Release | undefined) {
  if (!release) return page
  return new HTMLRewriter()
    .on('[data-hb-release]', {
      element: (el) => void el.removeAttribute('hidden'),
    })
    .on('a[data-hb-release-link]', {
      element(el) {
        el.setAttribute('href', release.url)
        el.setInnerContent(release.tag)
      },
    })
    .transform(page)
}
