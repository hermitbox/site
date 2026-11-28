#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-only
# Builds, checks and deploys hermitbox.dev's Worker with pinned wrangler. CLOUDFLARE_API_TOKEN and
# CLOUDFLARE_ACCOUNT_ID come from the environment; nothing here holds a secret.
set -eu
cd "$(dirname "$0")/.."
bun install --frozen-lockfile
bun run check
WRANGLER_SEND_METRICS=false exec bunx wrangler@4.169.0 deploy "$@"
