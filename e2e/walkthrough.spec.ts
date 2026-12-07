/** Opens every page for each role and fails on crashes, console errors, 5xx responses or a missing page heading. */
import { type DemoRole, expect, hasLogin, settle, stateFile, test } from './fixtures'

const EVERYONE = [
  '/', '/profile', '/notifications', '/employees', '/org-chart', '/attendance', '/leave', '/leave/calendar',
  '/payroll', '/expenses', '/helpdesk', '/announcements', '/policies', '/performance', '/assets', '/lifecycle',
]
const APPROVERS = ['/attendance/team', '/leave/approvals', '/leave/balances', '/approvals', '/attendance/regularizations', '/attendance/roster', '/attendance/overtime', '/reports', '/recruitment']
const STAFF = [
  '/employees/new', '/attendance/records', '/organization', '/settings',
  '/settings/leave-types', '/audit',
]

const PAGES: Record<DemoRole, string[]> = {
  employee: EVERYONE,
  manager: [...EVERYONE, ...APPROVERS],
  hr: [...EVERYONE, ...APPROVERS, ...STAFF],
  admin: [...EVERYONE, ...APPROVERS, ...STAFF],
}

for (const role of Object.keys(PAGES) as DemoRole[]) {
  test.describe(`${role} pages`, () => {
    test.skip(!hasLogin(role), `no ${role} login in e2e/.credentials.json`)
    test.use({ storageState: stateFile(role) })
    for (const path of PAGES[role]) {
      test(`${role} ${path}`, async ({ page, problems }) => {
        await page.goto(path)
        await settle(page)
        await expect(page.getByRole('heading', { name: 'Page not found' })).toHaveCount(0)
        await expect(page.getByRole('heading', { name: 'Access restricted' })).toHaveCount(0)
        expect(problems.errors, 'browser errors').toEqual([])
        expect(problems.serverErrors, 'server errors').toEqual([])
      })
    }
  })
}

test.describe('role limits', () => {
  test.skip(!hasLogin('employee'), 'no employee login in e2e/.credentials.json')
  test.use({ storageState: stateFile('employee') })
  test('an employee cannot open HR-only pages', async ({ page }) => {
    for (const path of ['/settings', '/audit', '/reports']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible()
    }
  })
})
