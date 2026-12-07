import { type Browser, type BrowserContext, type ConsoleMessage, expect, type Page, test as base } from '@playwright/test'

import fs from 'node:fs'
import path from 'node:path'

/**
 * Logins come from e2e/.credentials.json (git-ignored, filled in by hand), e.g.
 *   { "admin": { "email": "...", "password": "..." }, "employee": { ... } }
 * Roles: admin, hr, manager, employee. Roles that are missing or have no password are skipped.
 */
export type DemoRole = 'admin' | 'hr' | 'manager' | 'employee'
export const ROLES: DemoRole[] = ['admin', 'hr', 'manager', 'employee']
type Creds = Partial<Record<DemoRole, { email: string; password: string }>>

const CRED_FILE = path.join(import.meta.dirname, '.credentials.json')
export const CREDENTIALS: Creds = fs.existsSync(CRED_FILE) ? JSON.parse(fs.readFileSync(CRED_FILE, 'utf-8')) : {}
export const hasLogin = (role: DemoRole) => Boolean(CREDENTIALS[role]?.email && CREDENTIALS[role]?.password)
export const stateFile = (role: DemoRole) => `e2e/.auth/${role}.json`

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/

export interface PageProblems {
  errors: string[]
  serverErrors: string[]
}

/**
 * Every test page: requests to anything but localhost are blocked (the suite must never leave this machine),
 * and uncaught page errors / 5xx API responses are collected so tests can assert there were none.
 */
/** Block every request that is not to this machine. */
export async function localOnly(context: BrowserContext) {
  await context.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname
    return LOCAL.test(host) ? route.continue() : route.abort('blockedbyclient')
  })
}

/** A separate signed-in page for `role` (same localhost-only guard). */
export async function pageAs(browser: Browser, role: DemoRole, baseURL: string) {
  const context = await browser.newContext({ storageState: stateFile(role), baseURL })
  await localOnly(context)
  return context.newPage()
}

export const test = base.extend<{ problems: PageProblems }>({
  context: async ({ context }, use) => {
    await localOnly(context)
    await use(context)
  },
  problems: async ({ page }, use) => {
    const problems: PageProblems = { errors: [], serverErrors: [] }
    page.on('pageerror', (e) => problems.errors.push(e.message))
    page.on('console', (m: ConsoleMessage) => {
      if (m.type() === 'error' && !/Failed to load resource|blockedbyclient|ERR_BLOCKED/.test(m.text())) problems.errors.push(m.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 500 && r.url().includes('/api/')) problems.serverErrors.push(`${r.status()} ${r.request().method()} ${r.url()}`)
    })
    await use(problems)
  },
})

export { expect }

export async function login(page: Page, role: DemoRole) {
  const cred = CREDENTIALS[role]
  if (!cred) throw new Error(`No credentials for ${role}`)
  await page.goto('/login')
  await page.locator('input[type="email"]').fill(cred.email)
  await page.locator('input[type="password"]').fill(cred.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  const alert = page.locator('[role="alert"], .text-rose-800').first()
  await Promise.race([
    page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 }),
    alert.waitFor({ timeout: 20_000 }).then(async () => { throw new Error(`Sign-in refused: ${await alert.innerText()}`) }),
  ])
}

/** Wait until lazy routes and their first queries have settled. */
export async function settle(page: Page) {
  await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {})
  await expect(page.locator('main h1, h1').first()).toBeVisible()
}
