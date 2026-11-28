# hermitbox.dev

The site at hermitbox.dev: the front page, the desktop download page and how to use Hermitbox with
your agent. The product's documentation is built from hermitbox/hermitbox at docs.hermitbox.dev.

```sh
bun install --frozen-lockfile
bun run dev      # http://127.0.0.1:4321
bun run check    # tests, types, build, and the build check
```

`bun run deploy` builds, checks and deploys the `hermitbox-site` Worker with pinned wrangler; it needs
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment. Each pull request gets a
preview at `pr-<n>-site.priv.hbx.sh` (`.github/workflows/preview.yml`).

- `src/pages/`: the pages, `llms.txt` and `llms-full.txt`.
- `src/lib/agents.ts`: the install line, the prompt and each agent's install step, read by every page.
- `src/lib/downloads.ts` and `worker/`: the desktop downloads and the Worker that serves the site.
- `public/design-system/`: the design system, vendored unchanged (`design-system.lock.json`).

AGPL-3.0-only. See [AGENTS.md](AGENTS.md) to contribute.
