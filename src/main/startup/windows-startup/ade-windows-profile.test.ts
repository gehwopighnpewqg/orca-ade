import { afterEach, describe, expect, it, vi } from 'vitest'
import { getPlatformUserDataPath } from '../../../cli/runtime/profile/metadata'
import { ADE_WINDOWS_PROFILE_DIRECTORY } from '../../../shared/app-lifecycle/identity/app-identity'
import { ensureWindowsAppDataPath } from './windows-app-data-path'
import { assertAdeWindowsProfilePath, isAdeWindowsProfilePath } from '../../../shared/app-lifecycle/identity/ade-windows-profile-path'
import { createRuntimeTransportMetadata } from '../../runtime/rpc/server/runtime-rpc-socket-metadata'
import { mkdtempSync, mkdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const roaming = 'C:\\Users\\Synthetic\\AppData\\Roaming'

function syntheticHost(explicitProfile?: string) {
  return {
    getPath: () => roaming,
    getName: () => 'orca',
    setPath: vi.fn(),
    commandLine: {
      hasSwitch: (name: string) => explicitProfile !== undefined && name === 'user-data-dir',
      getSwitchValue: () => explicitProfile ?? ''
    }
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

  it('rejects foreign profile arguments and preserves non-Windows startup', () => {
    const foreign = syntheticHost(join(roaming, 'orca'))
    expect(() => ensureWindowsAppDataPath(foreign, {}, 'win32', ADE_WINDOWS_PROFILE_DIRECTORY)).toThrow()
    expect(foreign.setPath).not.toHaveBeenCalled()
    const expected = roaming + '\\orca-ade'
    const explicit = syntheticHost(expected)
    ensureWindowsAppDataPath(explicit, {}, 'win32', ADE_WINDOWS_PROFILE_DIRECTORY)
    expect(explicit.setPath).toHaveBeenCalledExactlyOnceWith('userData', expected)
    expect(isAdeWindowsProfilePath(roaming + '\\orca-ade\\..\\orca', roaming)).toBe(false)

    const linux = syntheticHost()
    ensureWindowsAppDataPath(linux, {}, 'linux', ADE_WINDOWS_PROFILE_DIRECTORY)
    expect(linux.setPath).not.toHaveBeenCalled()
  })
})

it('uses an ADE-specific Windows RPC pipe', () => {
  expect(createRuntimeTransportMetadata(roaming, 123, 'win32', 'synthetic')).toEqual({
    kind: 'named-pipe',
    endpoint: '\\\\.\\pipe\\orca-ade-123-synt'
  })
})

it.skipIf(process.platform !== 'win32')('rejects an ADE root junction into an upstream profile', () => {
  const parent = mkdtempSync(join(tmpdir(), 'ade-profile-'))
  try {
    const original = join(parent, 'orca')
    const ade = join(parent, ADE_WINDOWS_PROFILE_DIRECTORY)
    mkdirSync(original)
    symlinkSync(original, ade, 'junction')
    expect(() => assertAdeWindowsProfilePath(ade, parent)).toThrow()
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})
