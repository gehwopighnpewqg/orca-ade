import { describe, expect, it } from 'vitest'
import { denyRpcMethodForCaller, type RpcCallerScope } from './rpc-caller-scope'

describe('ADE Windows RPC boundary', () => {
  it('refuses paired callers even when their upstream permission would allow host commands', () => {
    const scopes: RpcCallerScope[] = [
      { kind: 'runtime-paired', grants: ['desktop-control'] },
      { kind: 'runtime-paired', grants: [], browser: true },
      { kind: 'mobile' },
      { kind: 'bot-share', botId: 'test', accountId: 'test', workspaceTier: true }
    ]
    for (const scope of scopes) {
      expect(denyRpcMethodForCaller(scope, 'terminal.create', 'workspace', 'not-shared', 'win32'))
        .toBe('Incoming paired runtime access is disabled on Orca ADE Windows.')
    }
    expect(
      denyRpcMethodForCaller({ kind: 'owner' }, 'computer.click', 'desktop-control', 'not-shared', 'win32')
    ).toBe('Computer Use is disabled in Orca ADE.')
    expect(
      denyRpcMethodForCaller({ kind: 'owner' }, 'status.get', 'workspace', 'not-shared', 'win32')
    ).toBeNull()
    expect(
      denyRpcMethodForCaller({ kind: 'runtime-paired', grants: [] }, 'terminal.create', 'workspace', 'not-shared', 'linux')
    ).toBeNull()
  })
})
