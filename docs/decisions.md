# Decisions

Each line records one choice hermitbox.dev made and why.

- hermitbox.dev is its own repository, licensed AGPL-3.0-only, reaching hermitbox only through its public API, SDK and CLI, so it releases on its own schedule and its CI never waits on hermitbox's.
- The site is built with Astro 7.4.12 (MIT) as static pages, because a maintained generator gives components and a plain-HTML build with no client framework.
- It is served by the Worker `hermitbox-site` with Workers Static Assets on Cloudflare; the Worker adds security headers, keeps every host but `hermitbox.dev` out of search engines with `X-Robots-Tag`, and fills the download page.
- Wrangler 4.169.0 (MIT OR Apache-2.0) deploys it, run with `bunx` at that version and never shipped.
- The design system's `tokens.css`, `components/bundle.css`, `components/bundle.js` and fonts are vendored unchanged under `public/design-system/`, pinned by SHA-256 in `design-system.lock.json`; `scripts/check-build.ts` fails if a byte differs. Its pixel art is copied verbatim into `src/lib/art.ts`.
- Fonts: Redaction (OFL-1.1), Departure Mono (OFL-1.1) and Schibsted Grotesk (OFL-1.1), served with the licence at `/licenses/OFL-1.1.txt` (text from SPDX's licence list).
- Every page carries the design system's agent panel: the install line `curl -fsSL https://hbx.sh | sh`, the copy-prompt, and a target per agent in the order Claude, Cursor, VS Code, Codex, ChatGPT, all read from `src/lib/agents.ts`.
- A target uses only the agent's documented install form, checked on 2026-11-28: Cursor's `cursor://anysphere.cursor-deeplink/mcp/install` link, `claude mcp add`, `code --add-mcp` (VS Code documents no install link) and `codex mcp add`. ChatGPT needs a public MCP endpoint, which hosted Hermitbox will provide, so its target says there is none yet.
- Agent configs point at `~/.local/bin/hermitbox` (Cursor through its `${userHome}` variable), the ordinary-user preset's path, because agents started from a desktop may not have it on `PATH`; no key ever goes in a config, since `hermitbox mcp` reads the saved credentials.
- `llms.txt` (after llmstxt.org) and `llms-full.txt` are generated from the same data as the pages.
- The download page reads `https://dl.hbx.sh/desktop/downloads.json` at request time (cached 5 minutes) and links only files that manifest lists on `dl.hbx.sh` with a SHA-512, an ML-DSA-65 statement and its signature; with no manifest it says no build is published.
- Copy buttons use the site's own handler (`src/scripts/copy.js`), not the design system's `bindCopy`, which shows "copied" even when the clipboard refuses: ours says so only after the write succeeds, and otherwise shows the full text selected to copy by hand.
- Each pull request from this repository uploads a preview version of `hermitbox-site` (`.github/workflows/preview.yml`, `scripts/preview.sh`, Wrangler `versions upload --preview-alias pr-<n>`), served at `pr-<n>-site.priv.hbx.sh` and `<commit>-site.priv.hbx.sh` by Hermitbox's preview router and linked in one comment on the pull request; uploading never changes production, and fork pull requests get no preview because they have no secrets.
- Biome 2.4.8 (MIT OR Apache-2.0), pinned in `package.json`, formats and lints the site with hermitbox's settings (`biome.json`, `.editorconfig`: two spaces, 110 columns, single quotes, no semicolons, organised imports, the recommended rules), so the three repositories read alike; `bun run check` runs `biome ci .` first, so the Preview job runs it with no job of its own.
