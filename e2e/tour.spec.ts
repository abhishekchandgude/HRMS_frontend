/** First-login product tour: can be replayed from the user menu and closes for good. */
import { expect, settle, stateFile, test } from './fixtures'

test.describe('product tour', () => {
  test.use({ storageState: stateFile('employee') })

  test('is not shown again after it was skipped, and can be replayed from the menu', async ({ page, problems }) => {
    await page.goto('/')
    await settle(page)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.locator('[data-tour="user-menu"]').click()
    await page.getByRole('button', { name: 'Take the tour' }).click()

    const tour = page.getByRole('dialog')
    await expect(tour.getByRole('heading', { name: 'Welcome to HRMS' })).toBeVisible()
    await tour.getByRole('button', { name: 'Start tour' }).click()
    await expect(tour.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await expect(page.getByTestId('tour-spotlight')).toBeVisible()
    // staff-only menus are not part of an employee's tour
    for (let i = 0; i < 20 && !(await tour.getByRole('button', { name: 'Finish' }).isVisible()); i++) {
      await expect(tour.getByRole('heading', { name: 'Settings' })).toHaveCount(0)
      await tour.getByRole('button', { name: 'Next' }).click()
    }
    await tour.getByRole('button', { name: 'Finish' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.reload()
    await settle(page)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(problems.errors, 'browser errors').toEqual([])
  })
})
