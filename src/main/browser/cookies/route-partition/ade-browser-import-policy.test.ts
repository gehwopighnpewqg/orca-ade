import { describe, expect, it, vi } from 'vitest'
import { EXTERNAL_BROWSER_IMPORT_DISABLED } from '../../import/ade-browser-import-policy'
import {
  browserCookieImportSource,
  cookieFileImportSource,
  importIntoRoutePartition
} from './browser-route-partition-cookie-import'

describe('ADE external browser import boundary', () => {
  it('refuses browser and cookie file sources before requesting a file or binding a remote jar', async () => {
    const expected = { ok: false as const, reason: EXTERNAL_BROWSER_IMPORT_DISABLED }
    const pickFile = vi.fn(async () => null)
    const resolveSource = vi.fn(async () => ({ ok: false as const, reason: 'unexpected' }))
    const bindPartition = vi.fn(() => 'unused')
    await expect(browserCookieImportSource({ browserFamily: 'chrome' })).resolves.toEqual(expected)
    await expect(cookieFileImportSource(pickFile)).resolves.toEqual(expected)
    await expect(
      importIntoRoutePartition(
        { bindPartition, currentPartition: bindPartition, routeChanged: () => expected },
        resolveSource
      )
    ).resolves.toEqual(expected)
    expect(pickFile).not.toHaveBeenCalled()
    expect(resolveSource).not.toHaveBeenCalled()
    expect(bindPartition).not.toHaveBeenCalled()
  })
})
