import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const site = 'http://127.0.0.1:5175'
const budget = 'agent-inspector-judge-assessment-v1'

// Firebase SDK and browser persistence are real. Only provider traffic is replaced in these tests.
async function isolatedProviders(page: Page, fail = false) {
  let signups = 0
  await page.context().route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin === site) return route.continue()
    if (url.hostname === 'www.google.com' && url.pathname === '/recaptcha/enterprise.js') {
      return route.fulfill({contentType:'application/javascript',
        body:"window.grecaptcha={enterprise:{ready:fn=>fn(),render:()=>0,execute:()=>Promise.reject(new Error('offline provider fixture'))}}" })
    }
    if (url.hostname !== 'identitytoolkit.googleapis.com') return route.abort()
    const user = 'fixture-guest-' + Math.max(1, signups)
    if (url.pathname.endsWith(':lookup')) return route.fulfill({json:{users:[{localId:user,providerUserInfo:[],lastLoginAt:'1000',createdAt:'1000'}]}})
    if (!url.pathname.endsWith(':signUp')) return route.abort()
    signups++
    if (fail) return route.fulfill({status:400,json:{error:{code:400,message:'OPERATION_NOT_ALLOWED'}}})
    const now = Math.floor(Date.now()/1000)
    const payload = {sub:'fixture-guest-'+signups,iat:now,exp:now+3600,auth_time:now,firebase:{sign_in_provider:'anonymous'}}
    const token = ['e30',Buffer.from(JSON.stringify(payload)).toString('base64url'),'fixture'].join('.')
    return route.fulfill({json:{localId:payload.sub,idToken:token,refreshToken:'offline-fixture',expiresIn:'3600'}})
  })
  return () => signups
}

test('signed-out hosted routes offer guest access and a public guide without mounting a workspace', async ({page})=>{
  await isolatedProviders(page)
  for (const route of ['/?next=https://example.test/#recorded-mission','/?experiment=coordination#emergent']) {
    await page.goto(site+route)
    await expect(page.getByRole('button',{name:'Continue as Guest'})).toBeEnabled()
    await expect(page.getByRole('button',{name:'Continue with Google'})).toHaveCount(0)
    await expect(page.getByRole('button',{name:'Present full network'})).toHaveCount(0)
    await expect(page.getByRole('heading',{name:'Recorded collective intelligence lab'})).toHaveCount(0)
    await expect(page.getByRole('link',{name:'Read the public mission guide'})).toHaveAttribute('href',/github\.com\/Rattishaids\/agent-inspector\/blob\/main\/docs\/FULFILMENT_EXPERIMENT\.md$/)
    expect(new URL(page.url()).origin).toBe(site)
  }
})

test('SDK guest session persists, signs out across tabs and preserves browser allowances across identities', async ({page,context})=>{
  const signups = await isolatedProviders(page)
  await page.goto(site+'/#live-assessment')
  await page.evaluate(key=>localStorage.setItem(key,'3000000000000'),budget)
  await page.getByRole('button',{name:'Continue as Guest'}).click()
  await expect(page.getByText('Guest session',{exact:true})).toBeVisible()
  await expect(page.getByRole('heading',{name:'Live synthetic assessment'})).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button',{name:'Sign out'})).toBeAttached()
  expect(signups()).toBe(1)
  const other = await context.newPage()
  await other.goto(site+'/?experiment=coordination#emergent')
  await expect(other.getByRole('heading',{name:'Recorded collective intelligence lab'})).toBeVisible()
  await other.getByRole('button',{name:'Sign out'}).click()
  await expect(page.getByRole('button',{name:'Continue as Guest'})).toBeVisible()
  await page.getByRole('button',{name:'Continue as Guest'}).click()
  await expect(page.getByText('Guest session',{exact:true})).toBeVisible()
  expect(signups()).toBe(2)
  expect(await page.evaluate(key=>localStorage.getItem(key),budget)).toBe('3000000000000')
})

test('unavailable anonymous provider keeps the workspace closed and shows a recoverable error',async({page})=>{
  await isolatedProviders(page,true)
  await page.goto(site)
  await page.getByRole('button',{name:'Continue as Guest'}).click()
  await expect(page.getByText(/This sign-in option is unavailable/)).toBeVisible()
  await expect(page.getByRole('button',{name:'Continue as Guest'})).toBeEnabled()
  await expect(page.getByRole('button',{name:'Continue with Google'})).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Sign out'})).toHaveCount(0)
})
