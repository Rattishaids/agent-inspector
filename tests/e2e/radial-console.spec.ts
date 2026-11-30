import { expect, test } from '@playwright/test'

test('radial workspace selects real task and artifact evidence and preserves keyboard controls', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/#fulfilment')
  await page.getByRole('button',{name:/Data manifest/}).click()
  await page.getByText('Inspect manifest data',{exact:true}).click()
  await expect(page.locator('.fx-input-manifest pre')).toContainText('North')
  await page.getByRole('button',{name:/Data manifest/}).click()
  await page.getByRole('button',{name:'Run experiment',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Validated allocation'})).toBeVisible()
  const network = page.locator('.fx-network')
  await expect(network.locator('.fx-node')).toHaveCount(11)
  await expect(network.locator('.fx-node.fx-plane-node')).toContainText('control plane')
  const resize = page.getByRole('separator',{name:'Resize independent Inspector'})
  await resize.focus()
  await page.keyboard.press('Home')
  await expect(resize).toHaveAttribute('aria-valuenow','220')

  const fold = page.locator('.fx-deck-tools').getByRole('button',{name:'Inspector',exact:true})
  await fold.click()
  await expect(page.getByRole('heading',{name:'Independent Inspector'})).toBeHidden()
  await page.getByLabel('Inspect worker',{exact:true}).selectOption('optimizer')
  await expect(page.getByRole('heading',{name:'Allocation Optimizer',exact:true})).toBeVisible()
  await expect(page.getByText('Behavioural fingerprint',{exact:true})).toBeVisible()
  await expect(page.getByText(/Artifact history · [1-9]/)).toBeVisible()

  await network.getByRole('button',{name:'Expand cluster',exact:true}).click()
  await expect(network.locator('.fx-branch-node').first()).toBeVisible()
  await network.locator('.fx-branch-node').filter({hasText:'Artifact'}).first().click()
  await expect(page.locator('.fx-inspect-body')).toContainText('write')

  await network.getByRole('button',{name:'Task dependencies',exact:true}).click()
  await expect(network.getByRole('region',{name:'Task dependency graph'})).toBeVisible()
  await network.getByRole('button',{name:'Artifact dependencies',exact:true}).click()
  await expect(network.getByRole('region',{name:'Artifact dependency graph'})).toBeVisible()
  await network.getByRole('button',{name:'Expand fulfilment network'}).click()
  await expect(network).toHaveClass(/fx-expanded/)
  await page.keyboard.press('Escape')
  await expect(network).not.toHaveClass(/fx-expanded/)

  await page.getByRole('group',{name:'Experiment evidence'}).getByRole('button',{name:'Communications',exact:true}).click()
  const journal = page.getByRole('region',{name:'Agent communication'})
  await expect(journal.locator('button').first()).toBeVisible()
  await journal.locator('button').first().click()
  await expect(page.locator('.fx-inspect-body')).toContainText('receipt')
  await page.setViewportSize({width:390, height:844})
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false)
  await network.getByRole('button',{name:'Agent communication',exact:true}).click()
  await network.getByRole('button',{name:'Collapse cluster',exact:true}).click()
  await expect.poll(() => network.locator('.fx-canvas').evaluate(canvas => {
    const bounds = canvas.getBoundingClientRect()
    return [...canvas.querySelectorAll('.fx-node')].filter(node => {
      const box = node.getBoundingClientRect()
      return box.width > 10 && box.left >= bounds.left - 1 && box.right <= bounds.right + 1 &&
        box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1
    }).length
  })).toBe(11)
})
