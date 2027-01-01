import type { Page } from '@playwright/test'
import { expect, signIn, test } from './fixtures'

const state = 's'.repeat(43)
const browser = 'b'.repeat(43)
const option = 'Continue with ChatGPT'

async function mockLogin(page: Page, baseURL: string, cancel = false) {
  let linked = false
  let linking = false
  let calls = 0
  await page.route('**/auth/chatgpt/*', async (route) => {
    const request = route.request()
    const method = new URL(request.url()).pathname.split('/').pop()
    const headers = {
      'access-control-allow-origin': baseURL,
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-headers': 'id-token,content-type',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    if (method === 'status') {
      return route.fulfill({ headers, json: { enabled: true, linked, origin: baseURL } })
    }
    if (method === 'start') {
      linking = request.postDataJSON().link
      if (linking) expect(request.headers()['id-token']).toBeTruthy()
      const url = 'https://auth.openai.com/api/accounts/authorize?state=' + state
      return route.fulfill({ headers, json: { url, state, browser } })
    }
    expect(request.postDataJSON()).toEqual({ state, browser, code: cancel ? null : 'test-code' })
    calls++
    if (cancel) return route.fulfill({ headers, status: 400, json: { detail: 'cancelled' } })
    if (linking) {
      expect(request.headers()['id-token']).toBeTruthy()
      linked = true
      return route.fulfill({ headers, json: { linked } })
    }
    return route.fulfill({ headers, json: { token: 'qa-custom-token' } })
  })
  await page.route('https://auth.openai.com/**', (route) =>
    route.fulfill({
      status: 302,
      headers: {
        location:
          baseURL +
          '/u/chatgpt?state=' +
          state +
          (cancel ? '&error=access_denied' : '&code=test-code'),
      },
    }),
  )
  return () => calls
}

test('ChatGPT sign-in keeps the Firebase session and local destination', async ({
  page,
  baseURL,
}) => {
  const count = await mockLogin(page, baseURL!)
  await page.goto('/u/login?next=/account')
  await expect(page.getByRole('button', { name: 'Google' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'X', exact: true })).toBeVisible()
  const exchanged = page.waitForRequest(
    (req) => req.method() === 'POST' && req.url().includes('accounts:signInWithCustomToken'),
  )
  await page.getByRole('button', { name: option }).click()
  expect((await exchanged).postDataJSON().token).toBe('qa-custom-token')
  await expect(page).toHaveURL(/\/account$/)
  await expect(page.getByText('qa@example.test', { exact: true }).first()).toBeVisible()
  expect(count()).toBe(1)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
})

test('registration cancellation and replay have no session', async ({ page, baseURL }) => {
  const count = await mockLogin(page, baseURL!, true)
  await page.goto('/u/register')
  await page.getByRole('button', { name: option }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'cancelled' })).toBeVisible()
  await expect(page).toHaveURL(/\/u\/chatgpt$/)
  await page.goto('/u/chatgpt?state=' + state + '&code=repeat')
  await expect(page.getByText(/request expired/)).toBeVisible()
  expect(count()).toBe(1)
})

test('an existing account can link ChatGPT without replacing the Firebase user', async ({
  page,
  baseURL,
}) => {
  const count = await mockLogin(page, baseURL!)
  await signIn(page)
  await page.getByRole('button', { name: 'Link ChatGPT' }).click()
  await expect(page.getByText('ChatGPT linked')).toBeVisible()
  await expect(page.getByText('qa@example.test', { exact: true }).first()).toBeVisible()
  expect(count()).toBe(1)
})

test('no ChatGPT control without backend configuration', async ({ page }) => {
  await page.route('**/auth/chatgpt/status', (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: { enabled: false },
    }),
  )
  const response = page.waitForResponse('**/auth/chatgpt/status')
  await page.goto('/u/login')
  await response
  await expect(page.getByRole('button', { name: option })).toHaveCount(0)
  await expect(page.locator('#login-email')).toBeVisible()
})
