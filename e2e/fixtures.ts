import { test as base, expect, type Page, type TestInfo } from '@playwright/test'

export { expect }

// Exercise the actual Firebase client. No production sign-in, email or billing.
export const test = base.extend({
  page: async ({ page, context, baseURL }, use) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    const user = {
      localId: 'qa-user',
      email: 'qa@example.test',
      emailVerified: true,
      displayName: 'Robin Hayes',
      providerUserInfo: [{ providerId: 'password', email: 'qa@example.test' }],
    }
    const now = Math.floor(Date.now() / 1000)
    const claims = Buffer.from(
      JSON.stringify({ sub: user.localId, iat: now, exp: now + 3600, auth_time: now }),
    ).toString('base64url')
    const token = { idToken: 'e30.' + claims + '.qa', refreshToken: 'local', expiresIn: '3600' }
    const app = new URL(baseURL!)
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (
        url.origin === app.origin ||
        (url.hostname === '127.0.0.1' && Number(url.port) === Number(app.port) + 100)
      )
        return route.continue()
      if (url.hostname === 'identitytoolkit.googleapis.com') {
        const action = url.pathname.split(':').pop()
        if (action === 'signUp') user.emailVerified = false
        if (action === 'update') user.emailVerified = true
        return route.fulfill({ json: action === 'lookup' ? { users: [user] } : { ...user, ...token } })
      }
      if (route.request().resourceType() === 'document')
        return route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><title>Local player</title>',
        })
      return route.abort('blockedbyclient')
    })
    await use(page)
    expect(errors, 'Unhandled browser errors').toEqual([])
  },
})

export async function signIn(page: Page) {
  await page.goto('/u/login?next=/account')
  await page.locator('#login-email').fill('qa@example.test')
  await page.locator('#login-password').fill('Password123!')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/\/account$/)
  await expect(page.getByText('qa@example.test', { exact: true }).first()).toBeVisible()
}

export async function shot(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    'Horizontal overflow',
  ).toBeLessThanOrEqual(1)
  await page.locator('main img:visible').evaluateAll((images) =>
    Promise.allSettled(
      images.map((el) => {
        const img = el as HTMLImageElement
        img.loading = 'eager'
        return img.decode()
      }),
    ),
  )
  const modal =
    (await page.getByRole('dialog').isVisible()) || (await page.getByRole('alertdialog').isVisible())
  const path = info.outputPath(name + '.png')
  await page.screenshot({ path, animations: 'disabled', fullPage: !modal })
  await info.attach(name, { path, contentType: 'image/png' })
}
