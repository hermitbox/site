// SPDX-License-Identifier: AGPL-3.0-only
/** /llms.txt, built at build time. */
import { llmsIndex } from '../lib/llms'
export const GET = () =>
  new Response(llmsIndex(), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  })
