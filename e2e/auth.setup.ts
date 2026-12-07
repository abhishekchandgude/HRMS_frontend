import { hasLogin, login, ROLES, stateFile, test } from './fixtures'

for (const role of ROLES) {
  test(`sign in as ${role}`, async ({ page }) => {
    test.skip(!hasLogin(role), `no ${role} login in e2e/.credentials.json`)
    await login(page, role)
    await page.context().storageState({ path: stateFile(role) })
  })
}
