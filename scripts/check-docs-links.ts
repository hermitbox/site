// SPDX-License-Identifier: AGPL-3.0-only
/** Fetches every docs.hermitbox.dev address the built site (dist/) links to, and fails unless each
 * answers 200 after redirects and, where it names a fragment, carries that id. A page the docs move
 * or remove fails the site's check instead of breaking a link on hermitbox.dev. */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { docsUrl } from '../src/lib/agents'

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  )

/** Every docs address in the built pages and text files, without trailing punctuation. */
export function docsLinks(dist: string) {
  const pattern = new RegExp(
    `${docsUrl.replaceAll('.', '\\.')}[^"'<>\\s)]*`,
    'g',
  )
  const found = new Set<string>()
  for (const file of walk(dist).filter((name) => /\.(html|txt|md)$/.test(name)))
    for (const match of readFileSync(file, 'utf8').matchAll(pattern))
      found.add(match[0].replace(/[.,:;]+$/, ''))
  return [...found].sort()
}

export async function brokenLinks(
  links: string[],
  fetcher: typeof fetch = fetch,
) {
  const pages = new Map<string, Promise<{ status: number; body: string }>>()
  const page = (url: string) => {
    if (!pages.has(url))
      pages.set(
        url,
        fetcher(url, { redirect: 'follow' }).then(async (answer) => ({
          status: answer.status,
          body: answer.ok ? await answer.text() : '',
        })),
      )
    return pages.get(url) as Promise<{ status: number; body: string }>
  }
  const broken: string[] = []
  for (const link of links) {
    const [url = link, fragment] = link.split('#')
    const { status, body } = await page(url)
    if (status !== 200) broken.push(`${link} answers ${status}`)
    else if (fragment && !body.includes(`id="${fragment}"`))
      broken.push(`${link} has no element with id "${fragment}"`)
  }
  return broken
}

if (import.meta.main) {
  const links = docsLinks('dist')
  const broken = await brokenLinks(links)
  if (broken.length) {
    console.error(`Docs links that don't resolve:\n${broken.join('\n')}`)
    process.exit(1)
  }
  console.log(
    `Docs links: ${links.length} addresses on docs.hermitbox.dev answer 200`,
  )
}
