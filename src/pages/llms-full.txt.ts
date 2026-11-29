// SPDX-License-Identifier: AGPL-3.0-only
/** /llms-full.txt, built at build time. */
import { llmsFull } from '../lib/llms'
export const GET = () =>
  new Response(llmsFull(), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  })
