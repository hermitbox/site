// SPDX-License-Identifier: AGPL-3.0-only
/** hermitbox.dev's Worker: serves the built site, fills the download page from dl.hbx.sh and the
 * front page's newest release from GitHub, sends www.hermitbox.dev to hermitbox.dev, and keeps
 * every other address (the workers.dev preview) out of search engines. */
import { fillDownloads, readManifest } from './download'
import { fillRelease, readRelease } from './release'

export const productionHost = 'hermitbox.dev'
const wwwHost = `www.${productionHost}`

type Env = { ASSETS: Fetcher }

const security: Record<string, string> = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.hostname === wwwHost) {
      url.hostname = productionHost
      return Response.redirect(url.toString(), 301)
    }
    let answer = await env.ASSETS.fetch(request)
    const filled = url.pathname === '/download/' || url.pathname === '/'
    if (url.pathname === '/download/' && answer.ok)
      answer = fillDownloads(answer, await readManifest())
    if (url.pathname === '/' && answer.ok)
      answer = fillRelease(answer, await readRelease())
    const headers = new Headers(answer.headers)
    for (const [name, value] of Object.entries(security))
      headers.set(name, value)
    if (filled) {
      headers.set('Cache-Control', 'public, max-age=60')
      headers.delete('ETag')
    }
    if (url.pathname.endsWith('.txt'))
      headers.set('Content-Type', 'text/plain; charset=utf-8')
    if (url.hostname !== productionHost)
      headers.set('X-Robots-Tag', 'noindex, nofollow')
    return new Response(answer.body, {
      status: answer.status,
      statusText: answer.statusText,
      headers,
    })
  },
} satisfies ExportedHandler<Env>
