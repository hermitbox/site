// SPDX-License-Identifier: AGPL-3.0-only
/** Which machine the download page puts first, from what real browsers report. */
import { describe, expect, test } from 'bun:test'
import { detect, fromHints, fromLegacy, offer } from '../src/lib/machine'

const ua = {
  safariMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  firefoxLinux:
    'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
  firefoxLinuxArm:
    'Mozilla/5.0 (X11; Linux aarch64; rv:133.0) Gecko/20100101 Firefox/133.0',
  edgeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  chromeOs:
    'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
}

describe('fromHints', () => {
  test('a Mac with Apple silicon and one with Intel', () => {
    expect(
      fromHints({ platform: 'macOS', architecture: 'arm', bitness: '64' }),
    ).toEqual({
      platform: 'macos',
      cpu: 'aarch64',
    })
    expect(
      fromHints({ platform: 'macOS', architecture: 'x86', bitness: '64' }),
    ).toEqual({
      platform: 'macos',
      cpu: 'x86_64',
    })
  })
  test('no cpu without a 64-bit answer, and nothing for a phone or another system', () => {
    expect(
      fromHints({ platform: 'Windows', architecture: 'x86', bitness: '32' }),
    ).toEqual({
      platform: 'windows',
    })
    expect(
      fromHints({ platform: 'Linux', architecture: '', bitness: '' }),
    ).toEqual({ platform: 'linux' })
    expect(fromHints({ platform: 'Android', mobile: true })).toBeUndefined()
    expect(
      fromHints({ platform: 'Chrome OS', architecture: 'x86', bitness: '64' }),
    ).toBeUndefined()
  })
})

describe('fromLegacy', () => {
  test('Safari never says which Mac it is', () => {
    expect(
      fromLegacy({
        platform: 'MacIntel',
        userAgent: ua.safariMac,
        maxTouchPoints: 0,
      }),
    ).toEqual({
      platform: 'macos',
    })
  })
  test('an iPad asking for the desktop site is not a Mac', () => {
    expect(
      fromLegacy({
        platform: 'MacIntel',
        userAgent: ua.safariMac,
        maxTouchPoints: 5,
      }),
    ).toBeUndefined()
  })
  test('Linux names its cpu, Windows is Windows', () => {
    expect(
      fromLegacy({ platform: 'Linux x86_64', userAgent: ua.firefoxLinux }),
    ).toEqual({
      platform: 'linux',
      cpu: 'x86_64',
    })
    expect(
      fromLegacy({ platform: 'Linux aarch64', userAgent: ua.firefoxLinuxArm }),
    ).toEqual({
      platform: 'linux',
      cpu: 'aarch64',
    })
    expect(
      fromLegacy({ platform: 'Win32', userAgent: ua.edgeWindows }),
    ).toEqual({ platform: 'windows' })
  })
  test('Android and ChromeOS get no answer', () => {
    expect(
      fromLegacy({ platform: 'Linux armv8l', userAgent: ua.chromeAndroid }),
    ).toBeUndefined()
    expect(
      fromLegacy({ platform: 'Linux x86_64', userAgent: ua.chromeOs }),
    ).toBeUndefined()
    expect(fromLegacy({})).toBeUndefined()
  })
})

describe('detect', () => {
  test('prefers the client hints', async () => {
    const browser = {
      platform: 'MacIntel',
      userAgent: ua.safariMac,
      userAgentData: {
        getHighEntropyValues: async () => ({
          platform: 'macOS',
          architecture: 'arm',
          bitness: '64',
        }),
      },
    }
    expect(await detect(browser)).toEqual({ platform: 'macos', cpu: 'aarch64' })
  })
  test('falls back when the hints are refused, and stops at a phone', async () => {
    const refused = {
      platform: 'Linux x86_64',
      userAgent: ua.firefoxLinux,
      userAgentData: {
        getHighEntropyValues: () =>
          Promise.reject(new Error('NotAllowedError')),
      },
    }
    expect(await detect(refused)).toEqual({ platform: 'linux', cpu: 'x86_64' })
    expect(
      await detect({
        userAgent: ua.chromeAndroid,
        userAgentData: { mobile: true },
      }),
    ).toBeUndefined()
  })
})

describe('offer', () => {
  test('a Mac whose cpu is unknown gets both dmgs, one whose cpu is known gets its own', () => {
    expect(offer({ platform: 'macos' })).toEqual([
      'macos-aarch64-dmg',
      'macos-x86_64-dmg',
    ])
    expect(offer({ platform: 'macos', cpu: 'x86_64' })).toEqual([
      'macos-x86_64-dmg',
    ])
    expect(offer({ platform: 'macos', cpu: 'aarch64' })).toEqual([
      'macos-aarch64-dmg',
    ])
  })
  test('Linux gets the AppImage for its cpu; Windows on Arm keeps the x64 installer', () => {
    expect(offer({ platform: 'linux', cpu: 'aarch64' })).toEqual([
      'linux-aarch64-appimage',
    ])
    expect(offer({ platform: 'linux' })).toEqual(['linux-x86_64-appimage'])
    expect(offer({ platform: 'windows', cpu: 'aarch64' })).toEqual([
      'windows-x86_64-exe',
    ])
  })
})
