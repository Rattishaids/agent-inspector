import { expect, type Page } from '@playwright/test'
import type { BudgetSettings } from '../src/types.ts'

export async function readBrowserBudget(page:Page) {
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Budget & usage'}).click()
  const cloud=page.getByLabel('Cloud-capable attempt ceiling')
  const tokens=page.getByLabel('Estimated token ceiling')
  return {
    budgets:{cloudRequests:Number(await cloud.inputValue()),estimatedTokens:Number(await tokens.inputValue()),
      concurrency:Number(await page.getByLabel('Parallel agent tasks').inputValue())},
    usage:{cloudAttempts:Number(await cloud.getAttribute('min')),estimatedTokens:Number(await tokens.getAttribute('min'))},
  }
}

export async function saveBrowserBudget(page:Page,budgets:BudgetSettings) {
  await page.getByLabel('Cloud-capable attempt ceiling').fill(String(budgets.cloudRequests))
  await page.getByLabel('Estimated token ceiling').fill(String(budgets.estimatedTokens))
  await page.getByLabel('Parallel agent tasks').selectOption(String(budgets.concurrency))
  await page.getByRole('button',{name:'Save budget controls'}).click()
  // Read the operator's applied limits from the mounted store, independently of the form draft.
  const meters=page.locator('.budget-meter')
  for (const [label,limit] of [['Cloud-capable attempts',budgets.cloudRequests],['Estimated tokens reserved to date',budgets.estimatedTokens]] as const) {
    const meter=meters.filter({hasText:label}).locator('small')
    await expect.poll(async()=>Number((await meter.innerText()).replace(/\D/g,''))).toBe(limit)
  }
}
