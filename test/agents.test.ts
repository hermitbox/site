// SPDX-License-Identifier: AGPL-3.0-only
/** The agent data every page shares: the fixed order, the prompt and the one real deep link. */
import { expect, test } from 'bun:test'
import {
  agents,
  cursorConfig,
  cursorLink,
  installLine,
  prompt,
} from '../src/lib/agents'
import { llmsFull, llmsIndex } from '../src/lib/llms'

test('agents come in the design system order', () => {
  expect(agents.map((agent) => agent.name)).toEqual([
    'Claude',
    'Cursor',
    'VS Code',
    'Codex',
    'ChatGPT',
  ])
})
test('the prompt carries the install line and never asks for a key', () => {
  expect(installLine).toBe('curl -fsSL https://hbx.sh | sh')
  expect(prompt).toContain(installLine)
  expect(prompt).toContain('never copy a key')
  expect(prompt).toContain('https://docs.hermitbox.dev/llms.txt')
})
test("Cursor's link carries its server config, base64 encoded, with no key", () => {
  const config = new URL(cursorLink).searchParams.get('config') ?? ''
  expect(JSON.parse(Buffer.from(config, 'base64').toString('utf8'))).toEqual(
    JSON.parse(cursorConfig),
  )
  expect(cursorConfig).not.toContain('KEY')
})
test('llms.txt follows llmstxt.org: an H1, a blockquote, then H2 link lists', () => {
  const lines = llmsIndex().split('\n')
  expect(lines[0]).toBe('# Hermitbox')
  expect(lines[2]?.startsWith('> ')).toBe(true)
  expect(llmsIndex()).toContain('## Optional')
  for (const agent of agents) expect(llmsFull()).toContain(`### ${agent.name}`)
})
test("llms-full.txt fences Cursor's JSON config as json and commands as sh", () => {
  expect(llmsFull()).toContain(`   \`\`\`json\n   ${cursorConfig}\n`)
  expect(llmsFull()).toContain(`   \`\`\`sh\n   ${installLine}\n`)
})
