import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const [repo, hosted, commit] = process.argv.slice(2)
assert.match(repo ?? '', /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/)
assert.match(hosted ?? '', /^https:\/\/[a-z\d-]+\.web\.app\/$/)
assert.match(commit ?? '', /^[a-f\d]{40}$/)

const context = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const browser = await context.newContext({ viewport: { width: 1600, height: 1050 }, reducedMotion: 'reduce' })
  const repoPage = await browser.newPage()
  const response = await repoPage.goto(repo, { waitUntil: 'domcontentloaded' })
  assert.equal(response?.status(), 200)
  await repoPage.getByRole('link', { name: 'Sign in', exact: true }).first().waitFor()
  assert.match(await repoPage.title(), /agent-inspector/i)
  assert.equal((await browser.cookies(repo)).some(cookie => ['user_session', '__Host-user_session'].includes(cookie.name)), false)

  const github = 'https://api.github.com/repos/' + new URL(repo).pathname.slice(1)
  const info = await (await browser.request.get(github)).json()
  assert.equal(info.private, false)
  assert.equal(info.license?.spdx_id, 'Apache-2.0')
  const head = await (await browser.request.get(github + '/commits/main')).json()
  assert.equal(head.sha, commit)
  const tree = await (await browser.request.get(github + '/git/trees/' + commit + '?recursive=1')).json()
  for (const path of ['LICENSE', 'src/App.tsx', 'server/fulfilment/mission.ts', 'public/fulfilment-replay.json']) {
    assert(tree.tree.some(item => item.path === path), 'Public repository is missing ' + path)
  }

  const page = await browser.newPage()
  const requests = []
  const failures = []
  page.on('request', request => requests.push(request.url()))
  page.on('pageerror', error => failures.push(error.name))
  page.on('response', r => {
    if (r.url().startsWith(hosted) && r.status() >= 400) failures.push('HTTP ' + r.status())
  })
  const paint = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const hosting = await page.goto(hosted)
  assert.equal(hosting?.status(), 200)
  await page.getByText('RECORDED LIVE RUN', { exact: true }).waitFor()
  await page.getByText('20 IN_CLOUD', { exact: true }).waitFor()
  assert.match(hosting.headers()['content-security-policy'] ?? '', /connect-src 'self'/)
  mkdirSync('artifacts', { recursive: true })

  await page.getByRole('button', { name: 'Parallel collaboration', exact: true }).click()
  await page.locator('.fx-network .react-flow__edge').first().waitFor()
  await paint()
  await page.screenshot({ path: 'artifacts/submission-hosted-collaboration.png' })

  await page.getByRole('button', { name: 'Blocked operation', exact: true }).click()
  await page.getByText(/Identical.*execution prevented/).waitFor()
  await paint()
  await page.screenshot({ path: 'artifacts/submission-hosted-denial.png' })

  await page.getByRole('button', { name: 'Clean recovery', exact: true }).click()
  await page.locator('.fx-lineage').getByText(/optimizer#1.*optimizer#2/).waitFor()
  await paint()
  await page.screenshot({ path: 'artifacts/submission-hosted-recovery.png' })

  await page.getByRole('button', { name: 'Validated result', exact: true }).click()
  await page.getByText('12 orders validated', { exact: true }).waitFor()
  await page.getByText('USD 27.45', { exact: true }).waitFor()
  await page.getByText('Artifact dependency graph', { exact: true }).click()
  await page.locator('.fx-dependencies').scrollIntoViewIfNeeded()
  await page.waitForFunction(() => document.querySelector('.fx-dependencies .react-flow__node')?.getBoundingClientRect().width > 32)
  await paint()
  await page.locator('.fx-dependencies').screenshot({ path: 'artifacts/submission-hosted-dependencies.png' })
  await page.screenshot({ path: 'artifacts/submission-hosted-result.png', fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  await paint()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
  await page.screenshot({ path: 'artifacts/submission-hosted-mobile.png', fullPage: true })
  const unexpectedRequests = requests.filter(url => !url.startsWith(hosted) || new URL(url).pathname.startsWith('/api/'))
  assert.deepEqual(unexpectedRequests, [])
  assert.deepEqual(failures, [])
  const api = await browser.request.get(new URL('/api/fulfilment/state', hosted).href)
  assert.equal(api.status(), 404)
  const report = { github: repo, githubStatus: response.status(), publicCommit: head.sha, license: info.license.spdx_id,
    hosting: hosted, hostingStatus: hosting.status(), signedOut: true, modelOrRuntimeCalls: 0, hostedRuntimeApiStatus: 404,
    mobileOverflow: false, browserErrors: 0, verifiedAt: new Date().toISOString() }
  writeFileSync('artifacts/public-release-verification.json', JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report))
} finally {
  await context.close()
}
