// SPDX-License-Identifier: AGPL-3.0-only
/** Checks the built site (dist/) before it is deployed: the design system is the vendored version,
 * byte for byte; every page carries the agent panel and its dialogs; the agent files exist. */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const lock = JSON.parse(readFileSync('design-system.lock.json', 'utf8')) as {
  files: Record<string, string>
}
const failures: string[] = []
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  )
for (const root of ['public/design-system', 'dist/design-system']) {
  const found = walk(root)
    .map((file) => relative(root, file))
    .sort()
  if (JSON.stringify(found) !== JSON.stringify(Object.keys(lock.files).sort()))
    failures.push(
      `${root} holds other files than design-system.lock.json lists`,
    )
  for (const [file, digest] of Object.entries(lock.files)) {
    const actual = createHash('sha256')
      .update(readFileSync(join(root, file)))
      .digest('hex')
    if (actual !== digest)
      failures.push(`${root}/${file} differs from the vendored design system`)
  }
}
const pages = walk('dist').filter((file) => file.endsWith('.html'))
for (const page of pages) {
  const html = readFileSync(page, 'utf8')
  for (const needle of [
    'class="hb-agent',
    'curl -fsSL https://hbx.sh | sh',
    'hb-agent__copy--primary',
    'data-copy-text=',
    'id="agent-cursor"',
    'rel="describedby"',
  ])
    if (!html.includes(needle)) failures.push(`${page} lacks ${needle}`)
}
// Downloads are dl.hbx.sh's own page; the site keeps no copy and never links one of its own.
const ownDownload = /href="\/download|hermitbox\.dev\/download/
for (const file of [
  ...pages,
  ...walk('dist').filter((file) => file.endsWith('.txt')),
])
  if (ownDownload.test(readFileSync(file, 'utf8')))
    failures.push(`${file} links /download/; link https://dl.hbx.sh instead`)
if (walk('dist').some((file) => file.startsWith(join('dist', 'download'))))
  failures.push('dist/download/ exists; the site has no download page')
for (const file of [
  'dist/llms.txt',
  'dist/llms-full.txt',
  'dist/favicon.svg',
  'dist/robots.txt',
])
  if (!readFileSync(file, 'utf8').length) failures.push(`${file} is empty`)
if (failures.length) {
  console.error(failures.join('\n'))
  process.exit(1)
}
console.log(
  `Build: ${pages.length} pages carry the agent panel; the design system matches its digests`,
)
