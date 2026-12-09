import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getRemoteHostPlatform } from '../../ssh/remote-host/ssh-remote-platform'
import { resolveUserDataPath } from '../../orcad/host-runtime/orcad-app-paths'
import { orcadActivationPath } from '../activation/orcad-activation-record-store'
import {
  orcadMachineDataRoot,
  orcadMachineHomeDir,
  orcadMachineHomeProbeCommand,
  parseOrcadMachineHomeProbe
} from '../host-state/orcad-machine-home'
import { unusedOrcadHostTransport } from '../testing/managed-host-transport.test-fixture'
import { resolveOrcadMachineHome } from './orcad-remote-context'
import { ORCAD_INSTALL_MODEL, RELAY_INSTALL_MODEL } from './remote-install-model'
import { computeRemoteInstallDir } from './remote-versioned-install'

const host = getRemoteHostPlatform('linux-x64')

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('ADE remote namespace', () => {
  it('uses separate state, activation and both managed install slot roots', async () => {
    const home = '/home/synthetic'
    const context = await resolveOrcadMachineHome(
      { conn: unusedOrcadHostTransport(), host },
      false,
      home
    )
    expect(context.userDataDir).toBe('/home/synthetic/.orca-ade')
    expect(orcadActivationPath(host, home)).toBe('/home/synthetic/.orca-ade-remote/orcad-active.json')
    expect(computeRemoteInstallDir(ORCAD_INSTALL_MODEL, home, '1.2.3')).toBe(
      '/home/synthetic/.orca-ade-remote/orcad-1.2.3'
    )
    expect(computeRemoteInstallDir(RELAY_INSTALL_MODEL, home, '1.2.3')).toBe(
      '/home/synthetic/.orca-ade-remote/relay-1.2.3'
    )
    const key = '0123456789abcdef'
    expect(orcadMachineHomeDir(host, home, key)).toBe(
      '/home/synthetic/.orca-ade-remote/hosts/0123456789abcdef'
    )
    expect(orcadMachineDataRoot(host, home, key)).toBe('/home/synthetic/.orca-ade-01234567')
  })

  it('uses independent headless defaults while preserving explicit overrides', () => {
    vi.stubEnv('ORCA_USER_DATA', '')
    vi.stubEnv('XDG_DATA_HOME', '')
    expect(resolveUserDataPath()).toBe(join(homedir(), '.orca-ade'))
    vi.stubEnv('XDG_DATA_HOME', join(tmpdir(), 'synthetic-xdg'))
    expect(resolveUserDataPath()).toBe(join(tmpdir(), 'synthetic-xdg', 'orca-ade'))
    vi.stubEnv('ORCA_USER_DATA', join(tmpdir(), 'synthetic-explicit'))
    expect(resolveUserDataPath()).toBe(join(tmpdir(), 'synthetic-explicit'))
  })

  it.runIf(process.platform === 'linux')('does not adopt upstream ownership records', () => {
    const home = mkdtempSync(join(tmpdir(), 'ade-namespace-'))
    try {
      const oldInstall = join(home, '.orca-remote')
      const oldOwners = join(home, '.orca', '.profile-state-access', 'maintenance')
      mkdirSync(oldInstall)
      mkdirSync(oldOwners, { recursive: true })
      const claim = JSON.stringify({ schemaVersion: 1, machineKey: '0123456789abcdef' })
      writeFileSync(join(oldInstall, 'orcad-machine.json'), claim)
      writeFileSync(join(oldInstall, 'orcad-active.json'), '{}')
      writeFileSync(join(oldOwners, 'old.owner'), JSON.stringify({ host: 'upstream-decoy' }))
      const output = execFileSync('/bin/sh', ['-c', orcadMachineHomeProbeCommand(host)], {
        encoding: 'utf8',
        env: { ...process.env, HOME: home, ORCA_MACHINE_NAME: '' }
      })
      const probe = parseOrcadMachineHomeProbe(output, host)
      expect(probe.claim.state).toBe('absent')
      expect(probe.dataRootOwners).toEqual([])
      expect(probe.loginHomeInstalled).toBe(false)
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  })
})
