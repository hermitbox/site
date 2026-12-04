// SPDX-License-Identifier: AGPL-3.0-only
/** The site as Markdown for agents: llms.txt (the index, after llmstxt.org) and llms-full.txt (every
 * page's content). Built from the same data as the pages. Not for the product docs, which publish
 * their own llms.txt at docs.hermitbox.dev. */
import {
  agentMarkdown,
  agents,
  cliInstall,
  docsPages,
  docsUrl,
  downloadUrl,
  installLine,
  prompt,
  repoUrl,
  sdkInstalls,
} from './agents'

const site = 'https://hermitbox.dev'
const summary =
  'Hermitbox gives AI agents and developers sandboxes on Linux machines they own: isolated computers that run commands, keep files, publish ports, and run browsers and desktops. A sandbox sleeps when idle, wakes on the next command, connection or API call, and can be snapshotted and forked. Isolation runs from a confined process to a Firecracker VM with its own kernel. One command installs it as an ordinary user. Open source under AGPL-3.0-only; SDKs and integrations are Apache-2.0.'

export function llmsIndex() {
  return `# Hermitbox

> ${summary}

Install: \`${installLine}\` (Linux x86_64 or aarch64, as an ordinary user, no root, no Docker; it asks nothing). Then connect an MCP client to \`hermitbox mcp\`, which reads the credentials the installer saved.

SDKs: \`${sdkInstalls.typescript}\`, \`${sdkInstalls.python}\`, \`${sdkInstalls.rust}\`. The CLI alone, on another Linux machine that uses a Hermitbox installed elsewhere: \`${cliInstall}\`.

## Site

- [Front page](${site}/): what Hermitbox is, and the install line, the prompt and the agent targets
- [Use with your agent](${site}/agents/): the prompt and each agent's own install step (Claude, Cursor, VS Code, Codex, ChatGPT)
- [Hermitbox Desktop](${downloadUrl}): the desktop app for Linux, macOS and Windows, with each file's SHA-512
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
  return `# Hermitbox

> ${summary}

Source: ${site}. Docs: ${docsUrl} (their own llms.txt is ${docsUrl}/llms.txt).

## Install

\`\`\`sh
${installLine}
\`\`\`

Run it as your own user on Linux (x86_64 or aarch64). No root, no Docker. It asks nothing, installs and starts Hermitbox, and prints its API URL and, on the first install, its key. The CLI lands in \`~/.local/bin/hermitbox\` (as root: \`/usr/local/bin/hermitbox\`).

## SDKs and the CLI

The SDKs install from npm, PyPI and crates.io:

\`\`\`sh
${sdkInstalls.typescript}
${sdkInstalls.python}
${sdkInstalls.rust}
\`\`\`

Python needs 3.12 or later and Rust 1.99 or later. Each SDK finds the installation on the same machine by itself; on another machine, set \`HERMITBOX_API_URL\` and \`HERMITBOX_API_KEY\` in the process's private environment. Docs: [TypeScript](${docsPages.typescript}), [Python](${docsPages.python}).

On another Linux machine (x86_64 or aarch64) that uses a Hermitbox installed elsewhere, the CLI alone installs from npm, beside the one-command installer:

\`\`\`sh
${cliInstall}
\`\`\`

## The prompt for your agent

Any agent that can run commands on your machine can do the whole setup from this prompt:

\`\`\`text
${prompt}
\`\`\`

## Use with your agent

\`hermitbox mcp\` is an MCP server over stdio. It reads the credentials the installer saved, so no key goes in any agent's config.

${agents.map(agentMarkdown).join('\n\n')}

## Hermitbox Desktop

The desktop app installs and runs Hermitbox on your own computer, as your own user: natively on Linux, in a small Linux VM on macOS, and in its own WSL2 distribution on Windows. Its window shows every sandbox live, creates new ones, opens shells and previews, and connects your agent. Download it from ${downloadUrl}, which lists the current version and each file with its SHA-512, and says how to check a download.

## Licence

Hermitbox is open source under AGPL-3.0-only. Its SDKs and integrations are Apache-2.0.
`
}
