// SPDX-License-Identifier: AGPL-3.0-only
/** MCP discovery for crawlers and clients: the AI Catalog at /.well-known/ai-catalog.json and
 * the MCP Server Card it points to, in the shapes of MCP's Server Card extension
 * (github.com/modelcontextprotocol/experimental-ext-server-card, `schema.ts` and
 * `docs/discovery.md`). `hermitbox mcp` runs on the person's own machine over stdio, which a card
 * has no remote for, so the card lists no endpoint and says how to start it under `_meta`. Not
 * for what the server offers, which docs.hermitbox.dev documents. */
import { docsPages, installLine, repoUrl } from '../src/lib/agents'
import type { Release } from './release'

export const catalogPath = '/.well-known/ai-catalog.json'
export const serverCardPath = '/.well-known/mcp/server-card.json'
/** The extension's media types and its one v1 schema, from `docs/discovery.md` and `schema.ts`. */
const catalogType = 'application/ai-catalog+json'
const serverCardType = 'application/mcp-server-card+json'
const serverCardSchema =
  'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json'
/** The card's name, reverse-DNS from the site's own domain, and its `_meta` namespace. */
const name = 'dev.hermitbox/hermitbox'
const meta = 'dev.hermitbox/local'

export function serverCard(release: Release | undefined) {
  return {
    $schema: serverCardSchema,
    name,
    // A card needs a version; without GitHub's answer it says which release it follows.
    version: release ? release.tag.replace(/^v/, '') : 'latest',
    title: 'Hermitbox',
    description:
      'Sandboxes for agents on Linux machines you own. A local stdio server: hermitbox mcp.',
    websiteUrl: docsPages.mcp,
    repository: { url: repoUrl, source: 'github' },
    _meta: {
      [meta]: {
        transport: 'stdio',
        command: 'hermitbox',
        args: ['mcp'],
        install: installLine,
        setup: docsPages.agents,
      },
    },
  }
}

export function aiCatalog(origin: string) {
  return {
    specVersion: '1.0',
    entries: [
      {
        identifier: 'urn:air:hermitbox.dev:mcp:hermitbox',
        type: serverCardType,
        url: `${origin}${serverCardPath}`,
      },
    ],
  }
}

/** The answer for a discovery path, or `undefined` for every other path. */
export async function discovery(
  url: URL,
  release: () => Promise<Release | undefined>,
) {
  const body =
    url.pathname === catalogPath
      ? { type: catalogType, value: aiCatalog(url.origin) }
      : url.pathname === serverCardPath
        ? { type: serverCardType, value: serverCard(await release()) }
        : undefined
  if (!body) return undefined
  return new Response(JSON.stringify(body.value, null, 2), {
    headers: {
      'Content-Type': body.type,
      'Cache-Control': 'public, max-age=3600',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET',
      'Access-Control-Allow-Headers': 'Content-Type, If-None-Match',
      'Access-Control-Expose-Headers': 'ETag',
    },
  })
}
