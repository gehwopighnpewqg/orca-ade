import { RuntimeClientError } from './runtime-client-error'

// ADE uses Orca as an SSH workspace, not a desktop automation bridge.
export function assertTeamAllowsComputerUse(): void {
  throw new RuntimeClientError('computer_use_disabled', 'Computer Use is disabled in Orca ADE.')
}
