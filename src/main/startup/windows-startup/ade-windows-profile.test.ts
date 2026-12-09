import { afterEach, describe, expect, it, vi } from 'vitest'
import { getPlatformUserDataPath } from '../../../cli/runtime/profile/metadata'
import { ADE_WINDOWS_PROFILE_DIRECTORY } from '../../../shared/app-lifecycle/identity/app-identity'
import { ensureWindowsAppDataPath } from './windows-app-data-path'

const roaming = 'C:\\Users\\Synthetic\\AppData\\Roaming'

function syntheticHost(explicitProfile = false) {
  return {
    getPath: () => roaming,
    getName: () => 'orca',
    setPath: vi.fn(),
    commandLine: { hasSwitch: (name: string) => explicitProfile && name === 'user-data-dir' }
  }
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('ADE Windows default profile namespace', () => {
  it('uses the same separate default profile for desktop and CLI', () => {
    vi.stubEnv('APPDATA', roaming)
    const host = syntheticHost()
    ensureWindowsAppDataPath(host, {}, 'win32', ADE_WINDOWS_PROFILE_DIRECTORY)
    const expected = 'C:\\Users\\Synthetic\\AppData\\Roaming\\orca-ade'
    expect(host.setPath).toHaveBeenCalledExactlyOnceWith('userData', expected)
    expect(getPlatformUserDataPath('win32')).toBe(expected)
  })

  it('preserves explicit profile arguments and does not change non-Windows startup', () => {
    const explicit = syntheticHost(true)
    ensureWindowsAppDataPath(explicit, {}, 'win32', ADE_WINDOWS_PROFILE_DIRECTORY)
    expect(explicit.setPath).not.toHaveBeenCalled()

    const linux = syntheticHost()
    ensureWindowsAppDataPath(linux, {}, 'linux', ADE_WINDOWS_PROFILE_DIRECTORY)
    expect(linux.setPath).not.toHaveBeenCalled()
  })
})
