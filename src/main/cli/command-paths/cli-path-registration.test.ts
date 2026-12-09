import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { removeTreeSync } from '../../../shared/file-write/windows-transient-lock-removal'
import { CliInstaller } from '../cli-installer'

describe('Portable ADE Windows CLI registration boundary', () => {
  it('refuses installation and leaves existing commands and PATH unchanged', async () => {
    const root = mkdtempSync(join(tmpdir(), 'orca-ade-cli-path-'))
    try {
      const resourcesPath = join(root, 'resources')
      const binDir = join(resourcesPath, 'bin')
      mkdirSync(binDir, { recursive: true })
      writeFileSync(join(binDir, 'orca.exe'), 'bundled')
      const existingCommand = join(root, 'orca.cmd')
      writeFileSync(existingCommand, 'original')
      const reader = vi.fn(async () => ({
        state: 'success' as const,
        value: 'C:\\Tools',
        expandable: true
      }))
      const writer = vi.fn(async (_value: string) => {})
      const installer = new CliInstaller({
        platform: 'win32',
        isPackaged: true,
        resourcesPath,
        userDataPath: join(root, 'userData'),
        execPath: join(root, 'Orca.exe'),
        appPath: root,
        homePath: root,
        localAppDataPath: root,
        commandPathOverride: existingCommand,
        userPathReader: reader,
        userPathMutationReader: reader,
        userPathWriter: writer
      })

      expect(await installer.getStatus()).toMatchObject({
        state: 'unsupported',
        supported: false
      })
      await expect(installer.install()).rejects.toThrow('Portable Orca ADE')
      expect(await installer.remove()).toMatchObject({ state: 'unsupported' })
      expect(reader).not.toHaveBeenCalled()
      expect(writer).not.toHaveBeenCalled()
      expect(readFileSync(existingCommand, 'utf8')).toBe('original')
      expect(readFileSync(join(binDir, 'orca.exe'), 'utf8')).toBe('bundled')
    } finally {
      removeTreeSync(root)
    }
  })
})
