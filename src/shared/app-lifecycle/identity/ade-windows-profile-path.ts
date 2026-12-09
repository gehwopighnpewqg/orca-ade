import { lstatSync, realpathSync } from 'node:fs'
import { win32 } from 'node:path'
import { ADE_WINDOWS_PROFILE_DIRECTORY } from './app-identity'

export function isAdeWindowsProfilePath(candidate: string, appData: string): boolean {
  return (
    win32.isAbsolute(candidate) &&
    win32.isAbsolute(appData) &&
    win32.resolve(candidate).toLowerCase() ===
      win32.resolve(appData, ADE_WINDOWS_PROFILE_DIRECTORY).toLowerCase()
  )
}

/** Refuse foreign roots and existing root junctions before profile access. */
export function assertAdeWindowsProfilePath(candidate: string, appData: string): void {
  if (!isAdeWindowsProfilePath(candidate, appData)) {
    throw new Error('Orca ADE refuses a profile outside its Windows AppData namespace.')
  }
  if (process.platform !== 'win32') {
    return
  }
  const parent = realpathSync.native(appData)
  const expected = win32.join(parent, ADE_WINDOWS_PROFILE_DIRECTORY)
  try {
    const entry = lstatSync(candidate)
    if (
      !entry.isDirectory() ||
      entry.isSymbolicLink() ||
      win32.resolve(realpathSync.native(candidate)).toLowerCase() !==
        win32.resolve(expected).toLowerCase()
    ) {
      throw new Error('Orca ADE refuses a redirected Windows profile directory.')
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error
    }
  }
}
