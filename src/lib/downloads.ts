// SPDX-License-Identifier: AGPL-3.0-only
/** Hermitbox Desktop's downloads: which files the page offers, and the manifest on dl.hbx.sh that
 * says where each one is. The page is built with every file unavailable; the Worker fills in the
 * published ones at request time. Not for building or signing the app (hermitbox/desktop does). */

export const manifestUrl = 'https://dl.hbx.sh/desktop/downloads.json'
export const downloadHost = 'dl.hbx.sh'

/** The desktop release key's public half (ML-DSA-65), kept in hermitbox/desktop. It is not the
 * daemon and CLI release key in hermitbox/hermitbox. Each version on dl.hbx.sh carries a copy beside
 * its files, at `desktopKeyBeside(version)`. */
export const desktopKeyFile = 'desktop-release.pem'
export const desktopKeyUrl = `https://github.com/hermitbox/desktop/blob/main/keys/${desktopKeyFile}`
export const desktopKeyRawUrl = `https://raw.githubusercontent.com/hermitbox/desktop/main/keys/${desktopKeyFile}`
export const desktopKeyBeside = (version: string) =>
  `https://${downloadHost}/desktop/${version}/${desktopKeyFile}`

/** Checking a download by hand. A file's statement (`<file>.statement`) is four lines, each ending
 * in a newline: `hermitbox-desktop release`, the version, the file's id and its SHA-512 in hex. Its
 * signature (`<file>.statement.sig`) is pure ML-DSA-65 over those bytes, with an empty context. */
export const verifyCommands = `# Download the desktop release key.
curl -fsSLO ${desktopKeyRawUrl}

# Check the statement's ML-DSA-65 signature with OpenSSL 3.5 or later.
openssl pkeyutl \\
  -verify \\
  -pubin \\
  -inkey ${desktopKeyFile} \\
  -rawin \\
  -in <file>.statement \\
  -sigfile <file>.statement.sig

# Print the file's SHA-512. It must match the statement's last line.
sha512sum <file>`

export type Platform = 'linux' | 'macos' | 'windows'
export type FileId = (typeof files)[number]['id']

/** Every file the page has a place for, in the order it shows them. `cpu` is the machine it runs on. */
export const files = [
  {
    id: 'linux-x86_64-appimage',
    platform: 'linux',
    label: 'AppImage',
    arch: 'x86_64',
    cpu: 'x86_64',
    main: true,
  },
  {
    id: 'linux-aarch64-appimage',
    platform: 'linux',
    label: 'AppImage',
    arch: 'arm64',
    cpu: 'aarch64',
    main: false,
  },
  {
    id: 'linux-x86_64-deb',
    platform: 'linux',
    label: '.deb',
    arch: 'x86_64',
    cpu: 'x86_64',
    main: false,
  },
  {
    id: 'linux-x86_64-rpm',
    platform: 'linux',
    label: '.rpm',
    arch: 'x86_64',
    cpu: 'x86_64',
    main: false,
  },
  {
    id: 'macos-aarch64-dmg',
    platform: 'macos',
    label: '.dmg',
    arch: 'Apple silicon',
    cpu: 'aarch64',
    main: true,
  },
  {
    id: 'macos-x86_64-dmg',
    platform: 'macos',
    label: '.dmg',
    arch: 'Intel',
    cpu: 'x86_64',
    main: false,
  },
  {
    id: 'windows-x86_64-exe',
    platform: 'windows',
    label: 'Installer (.exe)',
    arch: 'x64',
    cpu: 'x86_64',
    main: true,
  },
  {
    id: 'windows-x86_64-msi',
    platform: 'windows',
    label: '.msi',
    arch: 'x64',
    cpu: 'x86_64',
    main: false,
  },
] as const

export type PublishedFile = {
  id: FileId
  url: string
  bytes: number
  sha512: string
  statement: string
  signature: string
}
export type Manifest = { version: string; files: PublishedFile[] }

const known = new Set<string>(files.map((file) => file.id))
const onDownloadHost = (value: unknown): value is string => {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      url.hostname === downloadHost &&
      !url.username &&
      !url.password
    )
  } catch {
    return false
  }
}

/** Reads the manifest's JSON. Anything malformed, unknown or off dl.hbx.sh is left out, so the page
 * never links somewhere else; an unusable manifest is `undefined` and the page says nothing is out. */
export function parseManifest(value: unknown): Manifest | undefined {
  if (!value || typeof value !== 'object') return undefined
  const { version, files: listed } = value as {
    version?: unknown
    files?: unknown
  }
  if (
    typeof version !== 'string' ||
    !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)
  )
    return undefined
  if (!Array.isArray(listed)) return undefined
  const seen = new Set<string>()
  const published = listed.filter((file): file is PublishedFile => {
    if (!file || typeof file !== 'object') return false
    const { id, url, bytes, sha512, statement, signature } = file as Record<
      string,
      unknown
    >
    if (typeof id !== 'string' || !known.has(id) || seen.has(id)) return false
    if (
      !onDownloadHost(url) ||
      !onDownloadHost(statement) ||
      !onDownloadHost(signature)
    )
      return false
    if (typeof bytes !== 'number' || !Number.isSafeInteger(bytes) || bytes <= 0)
      return false
    if (typeof sha512 !== 'string' || !/^[0-9a-f]{128}$/.test(sha512))
      return false
    seen.add(id)
    return true
  })
  const href = (value: string) => new URL(value).href
  const normal = published.map((file) => ({
    id: file.id,
    url: href(file.url),
    bytes: file.bytes,
    sha512: file.sha512,
    statement: href(file.statement),
    signature: href(file.signature),
  }))
  return normal.length ? { version, files: normal } : undefined
}

export function size(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.ceil(bytes / 1024)} KB`
}
