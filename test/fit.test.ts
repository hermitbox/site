// SPDX-License-Identifier: AGPL-3.0-only
/** Every built page fits phone, tablet and desktop widths (320, 390, 768 and 1440px): nothing a
 * reader sees is cut at the screen's edge (text wraps, a long command scrolls inside its own box,
 * cards fit the gutter), and every scene's crab is whole and in the open, not cut off or under a
 * card. It opens dist/ (built by `bun run build`) in Chrome through playwright-core: CHROME_PATH,
 * or Chrome where it usually is. It is not for visual styling or how a page looks. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { type Browser, chromium, type Page } from 'playwright-core'

const widths = [320, 390, 768, 1440] as const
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

/** The scene crabs a reader can't see whole, as "scene's class crab n: cut" or "covered by tag.class".
 * Runs in the page and scrolls it. A crab's place comes from the scene engine (`el._hb`: its art
 * pixel size and each crab's feet, the sprite 36 art pixels wide and 26 tall above them). Cut: the
 * sprite runs past its scene or the screen. Covered: at any of 20 points across it, the first thing
 * on top that paints (a background, an image or control, or text of its own) is not the scene's. */
export function crabsHidden(): string[] {
  type Crab = { x: number; y: number }
  type Engine = { o: { px: number }; crabs: Crab[] }
  const width = document.documentElement.clientWidth
  const paints = (el: Element) => {
    const style = getComputedStyle(el)
    return (
      style.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
      style.backgroundImage !== 'none' ||
      /^(img|svg|canvas|video|input|button|select|textarea)$/i.test(
        el.tagName,
      ) ||
      Array.from(el.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
      )
    )
  }
  // What hides this crab of this scene, or null when it is whole and in the open.
  const hides = (el: HTMLElement, canvas: Element, px: number, crab: Crab) => {
    const sprite = () => {
      const c = canvas.getBoundingClientRect()
      return {
        left: c.left + (crab.x - 18) * px,
        right: c.left + (crab.x + 18) * px,
        top: c.top + (crab.y - 26) * px,
        bottom: c.top + crab.y * px,
      }
    }
    const first = sprite()
    window.scrollBy(0, (first.top + first.bottom) / 2 - innerHeight / 2)
    const s = sprite()
    const scene = el.getBoundingClientRect()
    if (
      s.left < Math.max(0, scene.left) - 0.5 ||
      s.right > Math.min(width, scene.right) + 0.5 ||
      s.top < scene.top - 0.5 ||
      s.bottom > scene.bottom + 0.5
    )
      return 'cut'
    for (let i = 1; i < 6; i++)
      for (let j = 1; j < 5; j++) {
        const x = s.left + ((s.right - s.left) * i) / 6
        const y = s.top + ((s.bottom - s.top) * j) / 5
        const over = document
          .elementsFromPoint(x, y)
          .find((hit) => el.contains(hit) || paints(hit))
        if (over && !el.contains(over))
          return `covered by ${[over.tagName.toLowerCase(), ...over.classList].join('.')}`
      }
    return null
  }
  const hidden: string[] = []
  for (const el of document.querySelectorAll<HTMLElement>('[data-hb-scene]')) {
    const engine = (el as HTMLElement & { _hb?: Engine })._hb
    const canvas = el.querySelector('canvas')
    if (!engine || !canvas) continue
    for (const [n, crab] of engine.crabs.entries()) {
      const why = hides(el, canvas, engine.o.px, crab)
      if (why) hidden.push(`${el.id || el.className} crab ${n}: ${why}`)
    }
  }
  return hidden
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

// How long Chrome may take to start and stop. A cold start on the Preview job's runner has taken
// longer than Bun's 5 s default for a hook.
const chromeMs = 60_000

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
}, chromeMs)

afterAll(async () => {
  await browser?.close()
  server?.stop(true)
}, chromeMs)

/** A page at this width. Reduced motion holds every scene on its first frame, so its crabs stay
 * where the engine placed them while they are checked. */
async function open(width: number): Promise<Page> {
  return browser.newPage({
    viewport: { width, height: 800 },
    reducedMotion: 'reduce',
  })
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

describe('crabsHidden', () => {
  const beach = (inside: string) =>
    `<div id="tide" data-hb-scene style="position:relative;width:300px;height:150px"><canvas width="100" height="50" style="width:300px;height:150px"></canvas></div>${inside}`
  const place = (page: Page, crabs: { x: number; y: number }[]) =>
    page.$eval(
      '#tide',
      (el, crabs) => Object.assign(el, { _hb: { o: { px: 3 }, crabs } }),
      crabs,
    )

  test('finds a crab under a card and one past the edge', async () => {
    const page = await open(390)
    await page.setContent(
      beach(
        '<div class="card" style="position:absolute;top:8px;left:8px;width:150px;height:150px;background:#0a1150"></div>',
      ),
    )
    await place(page, [
      { x: 30, y: 40 },
      { x: 95, y: 40 },
    ])
    expect(await page.evaluate(crabsHidden)).toEqual([
      'tide crab 0: covered by div.card',
      'tide crab 1: cut',
    ])
    await page.close()
  }, 30_000)

  test('lets a crab in the open through, under a see-through box', async () => {
    const page = await open(390)
    await page.setContent(
      beach(
        '<div style="position:absolute;top:8px;left:8px;width:300px;height:150px"></div>',
      ),
    )
    await place(page, [{ x: 50, y: 40 }])
    expect(await page.evaluate(crabsHidden)).toEqual([])
    await page.close()
  }, 30_000)
})

describe('every page fits', () => {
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
        for (const line of await page.evaluate(crabsHidden))
          cut.push(`${path} ${line}`)
        await page.close()
      }
      expect(cut).toEqual([])
    }, 120_000)
})
