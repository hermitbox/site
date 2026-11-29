// SPDX-License-Identifier: AGPL-3.0-only
/** The site as Markdown for agents: llms.txt (the index, after llmstxt.org) and llms-full.txt (every
 * page's content). Built from the same data as the pages. Not for the product docs, which publish
 * their own llms.txt at docs.hermitbox.dev. */
import {
  agentMarkdown,
  agents,
  docsPages,
  docsUrl,
  installLine,
  prompt,
  repoUrl,
} from './agents'
import {
  desktopKeyBeside,
  desktopKeyUrl,
  files,
  manifestUrl,
  type Platform,
  verifyCommands,
} from './downloads'

const site = 'https://hermitbox.dev'
const summary =
  'Hermitbox runs sandboxes on Linux machines you own, installed with one command as an ordinary user. Each sandbox runs commands and keeps files; it can sleep when idle, wakes on the next command, connection or API call, and can be snapshotted and forked. Open source under AGPL-3.0-only; SDKs and integrations are Apache-2.0.'

export function llmsIndex() {
  return `# Hermitbox

> ${summary}

Install: \`${installLine}\` (Linux x86_64 or aarch64, as an ordinary user, no root, no Docker; it asks nothing). Then connect an MCP client to \`hermitbox mcp\`, which reads the credentials the installer saved.

## Site

- [Front page](${site}/): what Hermitbox is, and the install line, the prompt and the agent targets
- [Use with your agent](${site}/agents/): the prompt and each agent's own install step (Claude, Cursor, VS Code, Codex, ChatGPT)
- [Hermitbox Desktop](${site}/download/): the desktop app for Linux, macOS and Windows, from dl.hbx.sh ([its manifest](${manifestUrl}) lists the current version and files)
- [Everything on this site as one file](${site}/llms-full.txt)

## Docs

- [Documentation index for agents](${docsUrl}/llms.txt): every docs page, with Markdown twins
- [Connect your agent](${docsPages.agents}): the same steps for each agent, in the docs
- [MCP](${docsPages.mcp}): the tools \`hermitbox mcp\` offers and its transports

## Optional

- [Source code](${repoUrl})
- [Releases](${repoUrl}/releases)
`
}

export function llmsFull() {
  const names = {
    linux: 'Linux',
    macos: 'macOS',
    windows: 'Windows',
  } as const satisfies Record<Platform, string>
  const platforms = (Object.keys(names) as Platform[])
    .map(
      (platform) =>
        `- ${names[platform]}: ${files
          .filter((f) => f.platform === platform)
          .map((f) => `${f.label} (${f.arch})`)
          .join(', ')}`,
    )
    .join('\n')
  return `# Hermitbox

> ${summary}

Source: ${site}. Docs: ${docsUrl} (their own llms.txt is ${docsUrl}/llms.txt).

## Install

\`\`\`sh
${installLine}
\`\`\`

Run it as your own user on Linux (x86_64 or aarch64). No root, no Docker. It asks nothing, installs and starts Hermitbox, and prints its API URL and, on the first install, its key. The CLI lands in \`~/.local/bin/hermitbox\` (as root: \`/usr/local/bin/hermitbox\`).

## The prompt for your agent

Any agent that can run commands on your machine can do the whole setup from this prompt:

\`\`\`text
${prompt}
\`\`\`

## Use with your agent

\`hermitbox mcp\` is an MCP server over stdio. It reads the credentials the installer saved, so no key goes in any agent's config.

${agents.map(agentMarkdown).join('\n\n')}

## Hermitbox Desktop

The desktop app installs and runs Hermitbox on your own computer, as your own user: natively on Linux, in a small Linux VM on macOS, and in its own WSL2 distribution on Windows. Its window shows every sandbox live, creates new ones, opens shells and previews, and connects your agent. Downloads come from dl.hbx.sh: ${manifestUrl} lists the current version and its files, and ${site}/download/ links them. Each published file is one of:

${platforms}

Neither build is signed by Apple or Microsoft: the macOS build is signed ad hoc and not notarised, and the Windows build carries a self-signed certificate Windows doesn't trust. On macOS, open it once from System Settings, Privacy & Security, "Open Anyway". On Windows, SmartScreen's "More info", then "Run anyway". Each published file has a SHA-512 and an ML-DSA-65 statement signed with the desktop release key (${desktopKeyUrl}; each version also carries a copy at ${desktopKeyBeside('<version>')}). The statement names the release, its version, the file's id and its SHA-512. To check a file by hand:

\`\`\`sh
${verifyCommands}
\`\`\`

## Licence

Hermitbox is open source under AGPL-3.0-only. Its SDKs and integrations are Apache-2.0.
`
}
