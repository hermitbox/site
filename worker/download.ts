// SPDX-License-Identifier: AGPL-3.0-only
/** Fills the built download page with the files dl.hbx.sh has published. Only files the manifest
 * lists, on dl.hbx.sh, get a link; everything else keeps the built "not published" state. */
import {
  type Manifest,
  manifestUrl,
  parseManifest,
  size,
} from '../src/lib/downloads'

/** How long a manifest is reused before dl.hbx.sh is asked again. */
export const manifestSeconds = 300
/** How long the download page waits for dl.hbx.sh, headers and body together, before it is served
 * in its built state. */
export const manifestDeadlineMs = 3000

export async function readManifest(
  fetcher: typeof fetch = fetch,
): Promise<Manifest | undefined> {
  try {
    const answer = await fetcher(manifestUrl, {
      cf: { cacheTtl: manifestSeconds, cacheEverything: true },
      signal: AbortSignal.timeout(manifestDeadlineMs),
    })
    return answer.ok ? parseManifest(await answer.json()) : undefined
  } catch {
    return undefined
  }
}

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ] as string,
  )

export function fillDownloads(page: Response, manifest: Manifest | undefined) {
  if (!manifest) return page
  const published = new Map(manifest.files.map((file) => [file.id, file]))
  const row = (id: string | null) =>
    id ? published.get(id as never) : undefined
  return new HTMLRewriter()
    .on('[data-dl-state]', {
      element: (el) => void el.setAttribute('data-dl-state', 'ready'),
    })
    .on('[data-dl-version]', {
      element: (el) => void el.setInnerContent(manifest.version),
    })
    .on('a[data-dl-file]', {
      element(el) {
        const file = row(el.getAttribute('data-dl-file'))
        if (!file) return
        el.setAttribute('href', file.url)
        el.removeAttribute('aria-disabled')
        el.setInnerContent(el.getAttribute('data-dl-name') ?? 'Download')
      },
    })
    .on('[data-dl-size]', {
      element(el) {
        const file = row(el.getAttribute('data-dl-size'))
        if (!file) return
        const name = new URL(file.url).pathname.split('/').at(-1) ?? 'download'
        const link = (href: string, text: string) =>
          `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>`
        el.setInnerContent(
          `${link(file.url, size(file.bytes))} · ${link(file.statement, 'statement')} · ${link(file.signature, 'signature')}<br><span class="sha" title="SHA-512 of ${escapeHtml(decodeURIComponent(name))}">${file.sha512}</span>`,
          { html: true },
        )
      },
    })
    .transform(page)
}
