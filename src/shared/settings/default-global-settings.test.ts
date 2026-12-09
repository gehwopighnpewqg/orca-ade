import { describe, expect, it } from 'vitest'
import { createGlobalSettingsFixture } from './global-settings-test-fixture'

describe('ADE agent permission defaults', () => {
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
