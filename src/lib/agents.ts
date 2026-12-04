// SPDX-License-Identifier: AGPL-3.0-only
/** The three ways in on every page: the install line, the copy-prompt and each agent's own install
 * step. Pages, dialogs, /agents/ and llms.txt all read this one list, so they never disagree.
 * Not for the product's behaviour: what `hermitbox mcp` does is documented at docs.hermitbox.dev. */

export const installLine = 'curl -fsSL https://hbx.sh | sh'
export const docsUrl = 'https://docs.hermitbox.dev'
/** Pages of docs.hermitbox.dev the site links to, by route. scripts/check-docs-links.ts fetches
 * every docs address in the built site, so a moved page fails the build. */
export const docsPages = {
  agents: `${docsUrl}/get-started/agents/`,
  cli: `${docsUrl}/get-started/cli/`,
  mcp: `${docsUrl}/reference/mcp/`,
  typescript: `${docsUrl}/sdk/typescript/`,
  python: `${docsUrl}/sdk/python/`,
  quickstart: `${docsUrl}/get-started/quickstart/`,
} as const
export const repoUrl = 'https://github.com/hermitbox/hermitbox'
/** Hermitbox Desktop's one download page: its version, its files and their SHA-512s. The site
 * keeps no copy of it. */
export const downloadUrl = 'https://dl.hbx.sh'

/** The SDKs' install lines, from npm, PyPI and crates.io, as the docs give them. */
export const sdkInstalls = {
  typescript: 'npm install hermitbox',
  python: 'pip install hermitbox',
  rust: 'cargo add hermitbox tokio --features tokio/macros,tokio/rt-multi-thread',
} as const
/** The CLI alone from npm, for Linux (x64 or arm64) machines that use a Hermitbox installed
 * elsewhere. The one-command installer stays the way to install Hermitbox itself. */
export const cliInstall = 'npm install -g @hermitbox/cli'

/** The ordinary-user preset installs the CLI here; a root install puts it in /usr/local/bin. */
export const userBinary = '~/.local/bin/hermitbox'
export const rootBinary = '/usr/local/bin/hermitbox'

export const promptLabel = 'Install Hermitbox and set it up for me'
export const prompt = [
  'Install Hermitbox on this machine and connect yourself to it.',
  `Run \`${installLine}\` as my ordinary user, never with sudo.`,
  `Then add \`hermitbox mcp\` to your MCP settings by its absolute path (${userBinary}).`,
  'It reads the credentials the installer saved, so never copy a key into a config file or this chat.',
  `For anything else, follow ${docsUrl}/llms.txt.`,
  'Prove it works: create a sandbox, run `echo hello` in it, show me the output, then delete it.',
].join('\n')

/** `lang` is the command's fence in llms-full.txt: a shell command unless it says otherwise. */
export type Step = {
  text: string
  command?: string
  lang?: 'sh' | 'json'
  link?: { label: string; href: string }
}
/** `button` is false where no one-step install exists yet: the agent keeps its section on /agents/ only.
 * `id` is also the agent's anchor on /agents/; `docs` is its own page in the docs. */
export type Agent = {
  id: string
  docs: string
  name: string
  lead: string
  steps: Step[]
  note?: string
  button?: boolean
}

const server = (command: string) => ({ command, args: ['mcp'] })
const base64 = (text: string) => Buffer.from(text, 'utf8').toString('base64')

/** Cursor resolves `${userHome}` in `command` (cursor.com/docs/context/mcp, read 2026-11-28). */
export const cursorConfig = JSON.stringify(
  // biome-ignore lint/suspicious/noTemplateCurlyInString: Cursor's own variable, not a template.
  server('${userHome}/.local/bin/hermitbox'),
)
export const cursorLink = `cursor://anysphere.cursor-deeplink/mcp/install?name=hermitbox&config=${base64(cursorConfig)}`

/** In the fixed order the design system gives: Claude, Cursor, VS Code, Codex, ChatGPT. */
export const agents: Agent[] = [
  {
    id: 'claude',
    docs: `${docsUrl}/integrations/claude/`,
    name: 'Claude',
    lead: 'Claude Code adds it with one command.',
    steps: [
      {
        text: 'Install Hermitbox, if this machine doesn’t have it.',
        command: installLine,
      },
      {
        text: 'Add the MCP server for your user:',
        command: `claude mcp add --transport stdio --scope user hermitbox -- ${userBinary} mcp`,
      },
      {
        text: 'Check it: `claude mcp get hermitbox`.',
      },
    ],
    note: 'No Claude Desktop extension is published. In Claude Desktop, paste the prompt, or connect it from Hermitbox Desktop.',
  },
  {
    id: 'cursor',
    docs: `${docsUrl}/integrations/cursor/`,
    name: 'Cursor',
    lead: 'Cursor opens its own install dialog from this link.',
    steps: [
      {
        text: 'Install Hermitbox, if this machine doesn’t have it.',
        command: installLine,
      },
      {
        text: 'Open the link and confirm in Cursor.',
        link: { label: 'Add to Cursor', href: cursorLink },
      },
      {
        text: 'Or put this server in `~/.cursor/mcp.json` under `mcpServers.hermitbox`:',
        command: cursorConfig,
        lang: 'json',
      },
    ],
  },
  {
    id: 'vs-code',
    docs: `${docsUrl}/integrations/vscode/`,
    name: 'VS Code',
    lead: 'VS Code adds it to your user profile with one command.',
    steps: [
      {
        text: 'Install Hermitbox, if this machine doesn’t have it.',
        command: installLine,
      },
      {
        text: 'Add the MCP server:',
        command: `code --add-mcp "{\\"name\\":\\"hermitbox\\",\\"type\\":\\"stdio\\",\\"command\\":\\"$HOME/.local/bin/hermitbox\\",\\"args\\":[\\"mcp\\"]}"`,
      },
      {
        text: 'Copilot’s agent mode lists the Hermitbox tools after a reload.',
      },
    ],
  },
  {
    id: 'codex',
    docs: `${docsUrl}/integrations/codex/`,
    name: 'Codex',
    lead: 'Codex adds it with one command.',
    steps: [
      {
        text: 'Install Hermitbox, if this machine doesn’t have it.',
        command: installLine,
      },
      {
        text: 'Add the MCP server:',
        command: `codex mcp add hermitbox -- ${userBinary} mcp`,
      },
      {
        text: 'It lands in `~/.codex/config.toml` as `[mcp_servers.hermitbox]`.',
      },
    ],
  },
  {
    id: 'chatgpt',
    docs: `${docsUrl}/integrations/chatgpt/`,
    name: 'ChatGPT',
    lead: 'ChatGPT on the web connects to MCP servers at a public HTTPS address. Hermitbox’s MCP server runs only on your machine, so there is nothing for ChatGPT to add.',
    steps: [
      {
        text: 'Give the prompt to an agent that runs on your machine, or use Codex.',
      },
    ],
    button: false,
  },
]

/** One agent's steps as Markdown, for /agents/ in llms-full.txt. */
export function agentMarkdown(agent: Agent) {
  const lines = [`### ${agent.name}`, '', agent.lead, '']
  agent.steps.forEach((step, i) => {
    lines.push(
      `${i + 1}. ${step.text}${step.link ? ` [${step.link.label}](${step.link.href})` : ''}`,
    )
    if (step.command)
      lines.push(
        '',
        `   \`\`\`${step.lang ?? 'sh'}`,
        `   ${step.command}`,
        '   ```',
      )
  })
  if (agent.note) lines.push('', agent.note)
  return lines.join('\n')
}

export const rootNote = `Installed as root? Use \`${rootBinary}\` instead of \`${userBinary}\`. No key goes in any config: \`hermitbox mcp\` reads the credentials the installer saved.`
export const platformLine =
  'Linux (x86_64 or aarch64), as your own user. No root, no Docker.'
