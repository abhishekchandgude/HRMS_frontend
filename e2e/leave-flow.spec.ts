/**
 * End-to-end leave journeys through the real UI on localhost. Every request created here is cancelled at the end,
 * so balances return to where they were (a cancelled request stays in history, marked "E2E test").
 */
import type { Page } from '@playwright/test'

import { type DemoRole, expect, hasLogin, pageAs, settle, stateFile, test } from './fixtures'

const REASON = 'E2E test - safe to ignore'

/** A weekday 70+ days ahead, so it is unlikely to clash with real leave. Shifted by `offset` weeks per test. */
function futureWeekday(offsetWeeks = 0) {
  const d = new Date()
  d.setDate(d.getDate() + 70 + offsetWeeks * 7)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  return d
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const shown = (d: Date) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) // "14 Feb 2027"

/** Apply for one day of the first leave type that has a working day free; returns the date or null. */
async function applyOneDay(page: Page, offsetWeeks: number): Promise<Date | null> {
  await page.goto('/leave')
  await settle(page)
  await page.getByRole('button', { name: 'Apply for leave' }).first().click()
  const dialog = page.getByRole('dialog')
  const options = dialog.locator('select').first().locator('option')
  if ((await options.count()) === 0) return null
  for (let attempt = 0; attempt < 4; attempt++) {
    const day = futureWeekday(offsetWeeks + attempt)
    const dates = dialog.locator('input[type="date"]')
    await dates.nth(0).fill(iso(day))
    await dates.nth(1).fill(iso(day))
    const preview = dialog.getByText(/Working days:|no working days|Insufficient|overlap|cannot/i).first()
    await preview.waitFor()
    if (!(await dialog.getByText(/Working days:\s*1/).count())) continue // holiday, overlap or no balance: try another week
    await dialog.getByPlaceholder(/Optional, but helps/).fill(REASON)
    await dialog.getByRole('button', { name: 'Submit request' }).click()
    await expect(dialog).toBeHidden()
    return day
  }
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  return null
}

function requestRow(page: Page, day: Date) {
  return page.locator('tr', { hasText: shown(day) }).first()
}

async function cancelRequest(page: Page, day: Date) {
  await page.goto('/leave')
  await settle(page)
  const row = requestRow(page, day)
  await row.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel request' }).click()
  await expect(requestRow(page, day)).toContainText('Cancelled')
}

test.describe('leave: apply and cancel (one user)', () => {
  const role: DemoRole = hasLogin('employee') ? 'employee' : 'admin'
  test.skip(!hasLogin(role), 'no login in e2e/.credentials.json')
  test.use({ storageState: stateFile(role) })

  test(`${role} applies for a day of leave, sees it listed, and cancels it`, async ({ page, problems }) => {
    const day = await applyOneDay(page, 0)
    test.skip(day === null, 'no leave type with a free working day and balance for this user')
    const row = requestRow(page, day!)
    await expect(row).toBeVisible()
    await expect(row).toContainText(/Pending|Approved/)
    await cancelRequest(page, day!)
    expect(problems.errors).toEqual([])
    expect(problems.serverErrors).toEqual([])
  })
})

test.describe('leave: employee applies, manager approves', () => {
  test.skip(!hasLogin('employee') || !hasLogin('manager'), 'needs employee and manager logins in e2e/.credentials.json')

  test('approval reaches the employee', async ({ browser, baseURL }) => {
    const employee = await pageAs(browser, 'employee', baseURL!)
    const manager = await pageAs(browser, 'manager', baseURL!)
    const day = await applyOneDay(employee, 6)
    test.skip(day === null, 'no leave type with a free working day and balance for the employee')

    await manager.goto('/leave/approvals')
    await settle(manager)
    await requestRow(manager, day!).getByRole('button', { name: 'Approve' }).click()
    await manager.getByRole('dialog').getByRole('button', { name: 'Approve' }).click()
    await expect(manager.getByText(/Leave approved|sent to HR/)).toBeVisible()

    await employee.goto('/leave')
    await settle(employee)
    await expect(requestRow(employee, day!)).toContainText(/Approved|Pending/)
    await cancelRequest(employee, day!)
  })
})

test.describe('reports', () => {
  const role: DemoRole = hasLogin('hr') ? 'hr' : 'admin'
  test.skip(!hasLogin(role), 'no admin/HR login in e2e/.credentials.json')
  test.use({ storageState: stateFile(role) })

  test(`${role} opens reports without errors`, async ({ page, problems }) => {
    await page.goto('/reports')
    await settle(page)
    expect(problems.errors).toEqual([])
    expect(problems.serverErrors).toEqual([])
  })
})
