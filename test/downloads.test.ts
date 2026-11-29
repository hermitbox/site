// SPDX-License-Identifier: AGPL-3.0-only
/** The manifest from dl.hbx.sh: what the page accepts, and how the Worker fills the built page. */
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  desktopKeyRawUrl,
  desktopKeyUrl,
  files,
  parseManifest,
  verifyCommands,
} from '../src/lib/downloads'
import { llmsFull } from '../src/lib/llms'
import { buttons } from '../src/lib/machine'
import {
  fillDownloads,
  manifestDeadlineMs,
  readManifest,
} from '../worker/download'

const sha = 'a'.repeat(128)
const good = {
  id: 'linux-x86_64-appimage' as const,
  url: 'https://dl.hbx.sh/desktop/0.1.0/Hermitbox-0.1.0-x86_64.AppImage',
  bytes: 92_000_000,
  sha512: sha,
  statement:
    'https://dl.hbx.sh/desktop/0.1.0/Hermitbox-0.1.0-x86_64.AppImage.statement',
  signature:
    'https://dl.hbx.sh/desktop/0.1.0/Hermitbox-0.1.0-x86_64.AppImage.statement.sig',
}

describe('parseManifest', () => {
  test('keeps a well-formed file on dl.hbx.sh', () => {
    expect(parseManifest({ version: '0.1.0', files: [good] })).toEqual({
      version: '0.1.0',
      files: [good],
    })
  })
  test('leaves out files off dl.hbx.sh, unknown, repeated or malformed', () => {
    const bad = [
      { ...good, url: 'https://example.com/Hermitbox.AppImage' },
      { ...good, url: 'http://dl.hbx.sh/x' },
      { ...good, url: 'https://user@dl.hbx.sh/x' },
      { ...good, statement: 'https://dl.hbx.sh.example.com/x' },
      { ...good, id: 'linux-riscv64-appimage' },
      { ...good, sha512: 'A'.repeat(128) },
      { ...good, bytes: 0 },
      { ...good, bytes: '9' },
      null,
    ]
    expect(parseManifest({ version: '0.1.0', files: bad })).toBeUndefined()
    expect(
      parseManifest({ version: '0.1.0', files: [good, good] })?.files,
    ).toHaveLength(1)
  })
  test('refuses a manifest without a version or files', () => {
    for (const value of [
      null,
      'x',
      {},
      { version: 'latest', files: [good] },
      { version: '0.1.0', files: {} },
    ])
      expect(parseManifest(value)).toBeUndefined()
  })
  test('normalises links so no quote reaches the page', () => {
    const quoted = { ...good, url: 'https://dl.hbx.sh/a"><script>x</script>' }
    const url = parseManifest({ version: '0.1.0', files: [quoted] })?.files[0]
      ?.url
    expect(url).not.toContain('"')
    expect(url).not.toContain('<')
  })
  test('every file id is unique', () => {
    expect(new Set(files.map((file) => file.id)).size).toBe(files.length)
  })
})

describe('readManifest', () => {
  const answer = (body: unknown, status = 200) =>
    (async () => Response.json(body, { status })) as unknown as typeof fetch
  test('reads a published manifest', async () => {
    expect(
      (await readManifest(answer({ version: '0.1.0', files: [good] })))?.files,
    ).toHaveLength(1)
  })
  test('is undefined when dl.hbx.sh has nothing or is unreachable', async () => {
    expect(await readManifest(answer({}, 404))).toBeUndefined()
    expect(
      await readManifest((async () => {
        throw new Error('no route')
      }) as unknown as typeof fetch),
    ).toBeUndefined()
  })
})

test(
  'readManifest gives up on a dl.hbx.sh that stalls, by its deadline',
  async () => {
    const stalled = ((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(init.signal?.reason),
        )
      })) as typeof fetch
    const started = Date.now()
    expect(await readManifest(stalled)).toBeUndefined()
    expect(Date.now() - started).toBeGreaterThanOrEqual(manifestDeadlineMs - 50)
  },
  manifestDeadlineMs + 2000,
)

describe('fillDownloads', () => {
  const built = () => {
    try {
      return readFileSync('dist/download/index.html', 'utf8')
    } catch {
      throw new Error('Run bun run build first')
    }
  }
  test('without a manifest the page says nothing is published', async () => {
    const html = await fillDownloads(new Response(built()), undefined).text()
    expect(html).toContain('data-dl-state="none"')
    expect(html).not.toContain('dl.hbx.sh/desktop/0.1.0')
  })
  test('with a manifest only published files get links', async () => {
    const manifest = parseManifest({ version: '0.1.0', files: [good] })
    const html = await fillDownloads(new Response(built()), manifest).text()
    expect(html).toContain('data-dl-state="ready"')
    expect(html).toContain(`href="${good.url}"`)
    expect(html).toContain('Download for Linux')
    expect(html).toContain(sha)
    expect(html).toContain('>0.1.0<')
    const every = (['linux', 'macos', 'windows'] as const).flatMap((platform) =>
      buttons(platform),
    )
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(every.length - 1)
  })
})

test('the version shown comes from the manifest, never a typed number', async () => {
  const built = readFileSync('dist/download/index.html', 'utf8')
  const manifest = parseManifest({ version: '0.1.2', files: [good] })
  const html = await fillDownloads(new Response(built), manifest).text()
  expect(html).toContain('>0.1.2<')
  expect(built).not.toMatch(/\b0\.1\.[0-9]+\b/)
})

describe('the desktop release key', () => {
  test('the download page and llms-full.txt point at the desktop key, never the daemon key', () => {
    const page = readFileSync('dist/download/index.html', 'utf8')
    for (const text of [page, llmsFull()]) {
      expect(text).toContain(desktopKeyUrl)
      expect(text).toContain(desktopKeyRawUrl)
      expect(text).not.toContain('release-keys.pem')
    }
    expect(verifyCommands).toContain('-inkey desktop-release.pem')
  })
})
