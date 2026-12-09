import { mkdirSync } from 'node:fs'
import { win32 } from 'node:path'
import { ADE_WINDOWS_PROFILE_DIRECTORY } from '../../../shared/app-lifecycle/identity/app-identity'
import { isAdeWindowsProfilePath } from '../../../shared/app-lifecycle/identity/ade-windows-profile-path'

export type WindowsAppDataPathHost = {
  getPath(name: 'appData'): string
  setPath(name: 'appData' | 'userData', value: string): void
  getName(): string
  commandLine: { hasSwitch(name: string): boolean; getSwitchValue?(name: string): string }
}

export function deriveWindowsAppDataPath(env: NodeJS.ProcessEnv): string {
  const appData = env.APPDATA?.trim()
  if (appData && win32.isAbsolute(appData)) {
    return appData
  }
  const userProfile = env.USERPROFILE?.trim()
  if (userProfile && win32.isAbsolute(userProfile)) {
    return win32.join(userProfile, 'AppData', 'Roaming')
  }
  throw new Error(
    'Orca could not find the Windows roaming AppData folder: Windows did not report it, and neither APPDATA nor USERPROFILE is set.'
  )
}

function readNativeAppDataPath(host: WindowsAppDataPathHost): string | null {
  try {
    return host.getPath('appData') || null
  } catch {
    return null
  }
}

/** Pin Windows profile paths before resolution: absent SSH/user profiles can make Chromium dereference null before Crashpad connects. */
export function ensureWindowsAppDataPath(
  host: WindowsAppDataPathHost,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  profileDirectoryName?: string
): void {
  if (platform !== 'win32') {
    return
  }
  let appData = readNativeAppDataPath(host)
  if (!appData) {
    appData = deriveWindowsAppDataPath(env)
    mkdirSync(appData, { recursive: true })
    host.setPath('appData', appData)
  }
  if (profileDirectoryName === ADE_WINDOWS_PROFILE_DIRECTORY) {
    if (
      host.commandLine.hasSwitch('user-data-dir') &&
      !isAdeWindowsProfilePath(host.commandLine.getSwitchValue?.('user-data-dir') ?? '', appData)
    ) {
      throw new Error('Orca ADE refuses an explicit foreign Windows profile.')
    }
    host.setPath('userData', win32.join(appData, ADE_WINDOWS_PROFILE_DIRECTORY))
    return
  }
  // Preserve userData already resolved from an explicit switch.
  if (host.commandLine.hasSwitch('user-data-dir')) {
    return
  }
  host.setPath('userData', win32.join(appData, profileDirectoryName ?? host.getName()))
}
