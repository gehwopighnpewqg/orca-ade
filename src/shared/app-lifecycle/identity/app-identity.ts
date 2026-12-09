export const ADE_WINDOWS_PROFILE_DIRECTORY = 'orca-ade'
export const ADE_WINDOWS_APP_USER_MODEL_ID = 'io.orcaade.workspace'
export const ADE_ORCAD_DATA_DIRECTORY = '.orca-ade'
export const ADE_ORCAD_XDG_DATA_DIRECTORY = 'orca-ade'

export type AppIdentity = {
  name: string
  isDev: boolean
  devLabel: string | null
  devBranch: string | null
  devWorktreeName: string | null
  devRepoRoot: string | null
  dockBadgeLabel: string | null
}
