// SPDX-License-Identifier: AGPL-3.0-only
/** The claims check: promises and typed versions are caught, and commands are read from a page as a
 * reader sees them, then looked up in the docs word for word. */
import { describe, expect, test } from 'bun:test'
import {
  missingFromDocs,
  pageCommands,
  pageText,
  siteCommands,
  unsourced,
} from '../scripts/check-claims'
import { installLine } from '../src/lib/agents'

describe('unsourced', () => {
  test('catches a promise of later and a typed version', () => {
    expect(
      unsourced(
        pageText(
          '<a href="https://dl.hbx.sh">Desktop app (soon)</a><p>It is being built now. Not published yet. Hermitbox v0.2.1, desktop 0.1.2.</p>',
        ),
      ),
    ).toEqual([
      '"soon"',
      '"being built"',
      '"yet"',
      'version v0.2.1',
      'version 0.1.2',
    ])
  })
  test('lets an address, an image tag and plain words through', () => {
    expect(
      unsourced(
        'Listens on 127.0.0.1:7331. Run alpine:3.22 with OpenSSL 3.5. Coming back to it wakes it is not a promise, but "becoming" is fine.',
      ),
    ).toEqual(['"Coming"'])
    expect(unsourced('A beam of light, a yeti and a betamax.')).toEqual([])
  })
  test('reads text, not scripts or markup', () => {
    expect(
      unsourced(
        pageText(
          '<script>const soon = "0.1.2"</script><p data-v="1.2.3">Now</p>',
        ),
      ),
    ).toEqual([])
  })
})

describe('commands', () => {
  test('reads command lines, inline commands and highlighted SDK calls', () => {
    const html =
      '<div class="cmd"><span class="p">$ </span>hermitbox run -- echo hi</div><p>Run <code>hermitbox doctor</code> in the box.</p><code>box.git.clone()</code><pre><code>hb.<span class="f">sandbox</span>()</code></pre>'
    expect([...pageCommands(html)].sort()).toEqual([
      'box.git.clone(',
      'hb.sandbox(',
      'hermitbox doctor',
      'hermitbox run -- echo hi',
    ])
  })
  test('the site lists its install line and prompt among what it tells people to run', () => {
    expect(siteCommands()).toContain(installLine)
    expect(siteCommands().length).toBeGreaterThan(8)
  })
  test('anything the docs lack is reported', () => {
    expect(
      missingFromDocs(
        ['hermitbox run', 'hermitbox teleport', 'hermitbox run'],
        'Use `hermitbox run -- echo hello`.',
      ),
    ).toEqual(['hermitbox teleport'])
  })
})
