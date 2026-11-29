// SPDX-License-Identifier: AGPL-3.0-only
/** Which computer the visitor's browser runs on, and which desktop files to put first for it. It reads
 * the browser's client hints (`navigator.userAgentData.getHighEntropyValues`), then
 * `navigator.platform` and the user agent. A phone, a tablet or anything else unknown gets no answer,
 * and the page keeps its order. Not for deciding what is published (the manifest does, downloads.ts). */
import { type FileId, files, type Platform } from './downloads'

export type Cpu = 'x86_64' | 'aarch64'
export type Machine = { platform: Platform; cpu?: Cpu }

/** What `getHighEntropyValues(['architecture', 'bitness', 'platform'])` answers (WICG UA Client Hints). */
export type Hints = {
  platform?: string
  architecture?: string
  bitness?: string
  mobile?: boolean
}
/** The older answers every browser still gives. */
export type Legacy = {
  platform?: string
  userAgent?: string
  maxTouchPoints?: number
}

const platforms: Record<string, Platform> = {
  macOS: 'macos',
  Windows: 'windows',
  Linux: 'linux',
}
const cpus: Record<string, Cpu> = { x86: 'x86_64', arm: 'aarch64' }

export function fromHints(hints: Hints): Machine | undefined {
  const platform = platforms[hints.platform ?? '']
  if (hints.mobile || !platform) return undefined
  const cpu =
    hints.bitness === '64' ? cpus[hints.architecture ?? ''] : undefined
  return cpu ? { platform, cpu } : { platform }
}

/** Safari reports an Apple silicon Mac as Intel (`MacIntel`), so a Mac found here has no cpu; an iPad
 * asking for the desktop site also says `MacIntel`, and only its touch points tell it apart. */
export function fromLegacy({
  platform = '',
  userAgent = '',
  maxTouchPoints = 0,
}: Legacy): Machine | undefined {
  if (/Android|iPhone|iPad|iPod|CrOS|Mobile/.test(userAgent)) return undefined
  const text = `${platform} ${userAgent}`
  if (/Win(32|64|dows)/.test(text)) return { platform: 'windows' }
  if (/Mac/.test(text))
    return maxTouchPoints > 1 ? undefined : { platform: 'macos' }
  if (!/Linux/.test(text)) return undefined
  const cpu = /x86_64|amd64/.test(text)
    ? 'x86_64'
    : /aarch64|arm64/.test(text)
      ? 'aarch64'
      : undefined
  return cpu ? { platform: 'linux', cpu } : { platform: 'linux' }
}

type UserAgentData = {
  mobile?: boolean
  getHighEntropyValues?: (hints: string[]) => Promise<Hints>
}

export async function detect(
  browser: Legacy & { userAgentData?: UserAgentData },
): Promise<Machine | undefined> {
  const data = browser.userAgentData
  if (data?.mobile) return undefined
  if (data?.getHighEntropyValues) {
    try {
      const found = fromHints(
        await data.getHighEntropyValues([
          'architecture',
          'bitness',
          'platform',
        ]),
      )
      if (found) return found
    } catch {
      // A browser may refuse high-entropy hints; the older answers still say something.
    }
  }
  return fromLegacy(browser)
}

/** A platform's download buttons: its main file and the same kind of file for its other cpus. */
export function buttons(platform: Platform) {
  const mine = files.filter((file) => file.platform === platform)
  const main = mine.find((file) => file.main)
  return mine.filter((file) => file.label === main?.label)
}

/** The buttons to show for a machine: the one for its cpu, both Mac builds when a Mac's cpu is
 * unknown, and otherwise the platform's main file. */
export function offer(machine: Machine): FileId[] {
  const choices = buttons(machine.platform)
  const exact = choices.filter((file) => file.cpu === machine.cpu)
  if (exact.length) return exact.map((file) => file.id)
  if (machine.platform === 'macos' && !machine.cpu)
    return choices.map((file) => file.id)
  return choices.filter((file) => file.main).map((file) => file.id)
}
