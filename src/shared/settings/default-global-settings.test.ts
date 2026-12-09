import { describe, expect, it } from 'vitest'
import { createGlobalSettingsFixture } from './global-settings-test-fixture'
import { isAgentStatusHooksEnabled } from '../agent-hook-listener/configuration/agent-status-hooks-setting'

describe('ADE agent permission defaults', () => {
  it('does not enable global status hooks without explicit opt-in', () => {
    expect(isAgentStatusHooksEnabled(undefined)).toBe(false)
    expect(isAgentStatusHooksEnabled(null)).toBe(false)
    expect(isAgentStatusHooksEnabled({})).toBe(false)
    expect(isAgentStatusHooksEnabled({ agentStatusHooksEnabled: false })).toBe(false)
    expect(isAgentStatusHooksEnabled({ agentStatusHooksEnabled: true })).toBe(true)
  })

  it('requires permission by default for terminal launches and new chats', () => {
    expect(createGlobalSettingsFixture()).toMatchObject({
      agentPermissionDefault: 'ask',
      agentPermissionOverrides: {},
      agentStatusHooksEnabled: false,
      nativeChatPermissionMode: 'ask',
      agentDefaultArgs: {},
      agentDefaultEnv: {},
      terminalAllowOsc52Clipboard: false,
      browserExtensionsEnabled: false,
      artifactSharingEnabled: false,
      browserClientHostedRemoteEnabled: false,
      agentBrowserUseEnabled: false
    })
  })
})
