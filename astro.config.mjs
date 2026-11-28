// SPDX-License-Identifier: AGPL-3.0-only
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://hermitbox.dev',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
})
