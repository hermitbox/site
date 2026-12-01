// SPDX-License-Identifier: AGPL-3.0-only
/** Every built page fits a phone: at 320 and 390px wide, nothing a reader sees is cut at the
 * screen's edge. Text wraps, a long command scrolls inside its own box, cards fit the gutter. It
 * opens dist/ (built by `bun run build`) in Chrome through playwright-core: CHROME_PATH, or Chrome
 * where it usually is. It is not for layout at desktop widths or for how a page looks. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { type Browser, chromium, type Page } from 'playwright-core'

const widths = [320, 390] as const
const dist = 'dist'
const chromes = [
  '/usr/bin/google-chrome',
  '/opt/pw-browsers/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]

/** The elements a reader sees cut at the screen's edge, as "tag.class "text" left..right of width".
 * Runs in the page. An element counts when it is partly inside the viewport and partly outside it.
 * Not counted: one wholly outside (hidden on purpose, like the skip link), decoration under
 * aria-hidden (scene canvases, textures), and one inside a box that scrolls sideways and fits. */
export function cutAtEdge(): string[] {
  const width = document.documentElement.clientWidth
  const fits = (r: DOMRect) => r.left >= -0.5 && r.right <= width + 0.5
  const scrollsInside = (el: Element) => {
    for (
      let box = el.parentElement;
      box && box !== document.body;
      box = box.parentElement
    ) {
      const overflow = getComputedStyle(box).overflowX
      if (overflow === 'auto' || overflow === 'scroll')
        return fits(box.getBoundingClientRect())
    }
    return false
  }
  const cut: string[] = []
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('[aria-hidden="true"]')) continue
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) continue
    if (r.right <= 0 || r.left >= width) continue
    if (fits(r) || scrollsInside(el)) continue
    const name = [el.tagName.toLowerCase(), ...el.classList].join('.')
    const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 32)
    cut.push(
      `${name} "${text}" ${Math.round(r.left)}..${Math.round(r.right)} of ${width}`,
    )
  }
  return cut
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

/** Each built page's address: dist/index.html is /, dist/agents/index.html is /agents/. */
function pagePaths(): string[] {
  return walk(dist)
    .filter((file) => file.endsWith('.html'))
    .map((file) =>
      `/${relative(dist, file)}`.replace(/(^|\/)index\.html$/, '$1'),
    )
    .sort()
}

let browser: Browser
let server: ReturnType<typeof Bun.serve>

beforeAll(async () => {
  if (!existsSync(join(dist, 'index.html')))
    throw new Error('No dist/index.html: run bun run build first')
  const executablePath =
    process.env.CHROME_PATH ?? chromes.find((path) => existsSync(path))
  if (!executablePath)
    throw new Error(`No Chrome at ${chromes.join(', ')}: set CHROME_PATH`)
  browser = await chromium.launch({ executablePath })
  server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch(request) {
      const path = new URL(request.url).pathname
      const file = Bun.file(
        join(dist, path.endsWith('/') ? `${path}index.html` : path),
      )
      return file.size
        ? new Response(file)
        : new Response(null, { status: 404 })
    },
  })
})

afterAll(async () => {
  await browser?.close()
  server?.stop(true)
})

async function open(width: number): Promise<Page> {
  return browser.newPage({ viewport: { width, height: 800 } })
}

describe('cutAtEdge', () => {
  test('finds a card wider than the screen and the text in it', async () => {
    const page = await open(390)
    await page.setContent(
      '<div class="card" style="width:500px"><p>Isolation tiers</p></div>',
    )
    expect(await page.evaluate(cutAtEdge)).toEqual([
      'div.card "Isolation tiers" 8..508 of 390',
      'p "Isolation tiers" 8..508 of 390',
    ])
    await page.close()
  }, 30_000)

  test('lets a scrolling command, decoration and a skip link through', async () => {
    const page = await open(390)
    await page.setContent(
      `<div style="overflow-x:auto;width:300px"><code style="white-space:nowrap">$ ${'hermitbox run '.repeat(9)}</code></div>
       <canvas aria-hidden="true" width="600" height="10"></canvas>
       <a style="position:absolute;left:-9999px" href="#main">Skip</a>`,
    )
    expect(await page.evaluate(cutAtEdge)).toEqual([])
    await page.close()
  }, 30_000)
})

describe('every page fits a phone', () => {
  for (const width of widths)
    test(`at ${width}px`, async () => {
      const cut: string[] = []
      for (const path of pagePaths()) {
        const page = await open(width)
        await page.goto(`http://127.0.0.1:${server.port}${path}`, {
          waitUntil: 'load',
        })
        await page.evaluate(() => document.fonts.ready)
        for (const line of await page.evaluate(cutAtEdge))
          cut.push(`${path} ${line}`)
        await page.close()
      }
      expect(cut).toEqual([])
    }, 120_000)
})
