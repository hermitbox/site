# hermitbox.dev

The site at hermitbox.dev: the front page and how to use Hermitbox with your agent. Hermitbox
Desktop downloads from [dl.hbx.sh](https://dl.hbx.sh). The product's documentation is built from
[hermitbox/hermitbox](https://github.com/hermitbox/hermitbox) at
[docs.hermitbox.dev](https://docs.hermitbox.dev).

```sh
# Install the pinned dependencies.
bun install --frozen-lockfile

# Serve the site at http://127.0.0.1:4321.
bun run dev

# Run Biome, the type check, the build, the build check, the docs-link and claims
# checks, and the tests.
bun run check
```

`bun run deploy` builds, checks and deploys the `hermitbox-site` Worker with pinned wrangler; it needs
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment. Each pull request gets a
preview at `pr-<n>-site.priv.hbx.sh` (`.github/workflows/preview.yml`).

- `src/pages/`: the pages, `llms.txt` and `llms-full.txt`.
- `src/lib/agents.ts`: the install line, the prompt and each agent's install step, read by every page.
- `src/lib/downloads.ts` and `worker/`: the desktop downloads, the desktop release key, the newest
  hermitbox release on the front page and the Worker that serves the site.
- `public/design-system/`: the design system, vendored unchanged (`design-system.lock.json`).

AGPL-3.0-only. See [AGENTS.md](AGENTS.md) to contribute.
