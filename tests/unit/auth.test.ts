import { describe, expect, it } from 'vitest'
import { authMessage } from '../../src/auth/session'

describe('public authentication messages',()=>{
  it.each([
    ['auth/popup-blocked','Allow pop-ups'],
    ['auth/popup-closed-by-user','window closed'],
    ['auth/unauthorized-domain','public guide'],
    ['auth/user-token-expired','session has ended'],
    ['auth/network-request-failed','connection'],
    ['auth/too-many-requests','temporarily limited'],
  ])('explains %s without returning provider payloads',(code,message)=>{
    const output=authMessage({code,message:'private-provider-trace'})
    expect(output).toContain(message)
    expect(output).not.toContain('private-provider-trace')
  })
  it('redacts unknown failures',()=>{
    expect(authMessage(new Error('private-provider-trace'))).toContain('public guide')
  })
})
