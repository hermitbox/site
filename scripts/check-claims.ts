// SPDX-License-Identifier: AGPL-3.0-only
/** Keeps the built site's claims pointed at a source. It fails on a word that promises something
 * later ("soon", "coming", "yet", "beta", "planned"), on a version typed into a page (versions come
 * from dl.hbx.sh and GitHub at request time), and on a command, an SDK call or a prompt line the
 * docs at docs.hermitbox.dev don't carry word for word. Not for links: check-docs-links.ts. */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  agents,
  cursorLink,
  docsUrl,
  installLine,
  prompt,
} from '../src/lib/agents'

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  )

const entities: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&amp;': '&',
  '&quot;': '"',
  '&#34;': '"',
  '&#39;': "'",
}
const decode = (html: string) =>
  html.replace(
    /&(lt|gt|amp|quot|#34|#39);/g,
    (entity) => entities[entity] ?? '',
  )

/** Markup removed until none is left, so tags that a removal joins together go too. */
function stripTags(html: string, gap: string) {
  let text = html
  for (;;) {
    const next = text
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, ' ')
      .replace(/<[^>]+>/g, gap)
    if (next === text) return text
    text = next
  }
}

/** What a reader sees of a page: its text, without scripts, styles or markup. */
export function pageText(html: string) {
  return decode(stripTags(html, ' '))
}

const promises =
  /\b(soon|coming|upcoming|beta|planned|roadmap|yet|being (?:built|made))\b/gi
const versions = /(?<![\d.])v?\d+\.\d+\.\d+(?!\.?\d)/g

/** Words that promise something later, and typed versions, in a page's text. */
export function unsourced(text: string) {
  return [
    ...[...text.matchAll(promises)].map((match) => `"${match[0]}"`),
    ...[...text.matchAll(versions)].map((match) => `version ${match[0]}`),
  ]
}

/** The commands and SDK calls a built page shows: its command lines, its inline commands and every
 * `box.`, `hb.` or `snapshot.` call in its text. */
export function pageCommands(html: string) {
  const found = new Set<string>()
  for (const match of html.matchAll(/<div class="cmd">([\s\S]*?)<\/div>/g))
    found.add(
      pageText(match[1] ?? '')
        .trim()
        .replace(/^\$\s*/, ''),
    )
  for (const match of html.matchAll(/<code[^>]*>([^<]*)<\/code>/g)) {
    const text = decode(match[1] ?? '').trim()
    if (/^(hermitbox|claude|codex|code|curl) /.test(text)) found.add(text)
  }
  // Code is highlighted token by token, so a call is read with the markup inside it removed
  // outright; a code element still starts a new word.
  const code = decode(stripTags(html.replace(/<(code|pre)\b/g, ' <$1'), ''))
  for (const match of code.matchAll(
    /\b(?:box|hb|snapshot)\.[A-Za-z]+(?:\.[A-Za-z]+)*\(/g,
  ))
    found.add(match[0])
  return found
}

/** What the site tells people to run or paste, from the data every page reads. */
export function siteCommands() {
  return [
    installLine,
    cursorLink,
    ...prompt.split('\n'),
    ...agents.flatMap((agent) =>
      agent.steps.flatMap((step) =>
        step.command && step.lang !== 'json' ? [step.command] : [],
      ),
    ),
  ]
}

export function missingFromDocs(commands: Iterable<string>, docs: string) {
  return [...new Set(commands)].filter((command) => !docs.includes(command))
}

if (import.meta.main) {
  const failures: string[] = []
  const commands = new Set(siteCommands())
  for (const file of walk('dist').filter((name) =>
    /\.(html|txt)$/.test(name),
  )) {
    const raw = readFileSync(file, 'utf8')
    const html = file.endsWith('.html')
    for (const found of unsourced(html ? pageText(raw) : raw))
      failures.push(`${file} says ${found}`)
    if (html) for (const command of pageCommands(raw)) commands.add(command)
  }
  const answer = await fetch(`${docsUrl}/llms-full.txt`)
  if (!answer.ok)
    failures.push(`${docsUrl}/llms-full.txt answers ${answer.status}`)
  else
    for (const command of missingFromDocs(commands, await answer.text()))
      failures.push(`the docs don't carry: ${command}`)
  if (failures.length) {
    console.error(`Claims without a source:\n${failures.join('\n')}`)
    process.exit(1)
  }
  console.log(
    `Claims: no promise or typed version; ${commands.size} commands and calls match the docs`,
  )
}
