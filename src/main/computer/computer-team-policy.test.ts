import { describe, expect, it } from 'vitest'
import { assertTeamAllowsComputerUse } from './computer-team-policy'

describe('ADE Computer Use policy', () => {
  it('refuses to start desktop control', () => {
    expect(() => assertTeamAllowsComputerUse()).toThrow('Computer Use is disabled in Orca ADE.')
  })
})
