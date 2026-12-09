// External browser profiles and exported credentials are not part of an ADE workspace.
// No runtime setting or remote caller can enable these imports.
export const EXTERNAL_BROWSER_IMPORT_DISABLED = 'External browser data import is disabled in Orca ADE.'

export function externalBrowserImportAllowed(): boolean {
  return false
}
