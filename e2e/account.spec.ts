import type { Page } from '@playwright/test'
import { test, expect, signIn, shot } from './fixtures'

const email = 'qa@example.test'
const password = 'Password123!'
const source = 'https://youtu.be/abcdefghijk'
const submit = '/submit?url=' + encodeURIComponent(source)
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const main = (page: Page) => page.getByRole('main')
const alert = (page: Page) => main(page).getByRole('alert')

async function login(page: Page) {
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await button(page, 'Sign in').click()
}

test('guest account, submission and checkout preserve the return path', async ({ page }) => {
  for (const path of ['/account', submit, '/plans/checkout/success']) {
    await page.goto(path)
    const link = main(page).getByRole('link', { name: 'Sign in', exact: true })
    await expect(link).toBeVisible()
    expect(new URL((await link.getAttribute('href')) || '', page.url()).searchParams.get('next')).toBe(
      path,
    )
    if (path !== '/plans/checkout/success') {
      const signup = main(page).getByRole('link', { name: 'Create account' })
      await expect(signup).toHaveAttribute('href', '/u/register?next=' + encodeURIComponent(path))
    }
  }
})

test('login validation, invalid credentials, retry and local redirect', async ({ page }, info) => {
  await page.goto('/u/login?next=//outside.test')
  await button(page, 'Sign in').click()
  await expect(page.getByLabel('Email', { exact: true })).toBeFocused()
  await expect(alert(page)).toHaveCount(2)
  await page.route(
    '**/accounts:signInWithPassword*',
    (route) => route.fulfill({ status: 400, json: { error: { message: 'INVALID_LOGIN_CREDENTIALS' } } }),
    { times: 1 },
  )
  await login(page)
  await expect(alert(page)).toHaveText('Incorrect email or password.')
  await shot(page, info, 'account-login')
  await button(page, 'Sign in').click()
  await expect(page).toHaveURL(/\/myhub$/)
})

test('registration mismatch, verification and resend', async ({ page }, info) => {
  await page.goto('/u/login?next=/plans')
  await page.getByRole('link', { name: 'Create an account' }).click()
  await expect(page).toHaveURL(/register\?next=%2Fplans/i)
  await expect(main(page).getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
    'href',
    '/privacypolicy',
  )
  await expect(main(page).getByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'href',
    '/u/login?next=%2Fplans',
  )
  await shot(page, info, 'account-register')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('short')
  const confirm = page.getByLabel('Confirm password')
  await confirm.fill('wrong')
  await button(page, 'Create account').click()
  await expect(alert(page)).toHaveCount(2)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await confirm.fill(password)
  await button(page, 'Create account').click()
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible()
  await button(page, 'Resend verification email').click()
  await expect(page.getByText('Verification email sent')).toBeVisible()
  await page.getByRole('button', { name: 'Dismiss notification' }).click()
  await page.getByRole('link', { name: 'Continue to sign in' }).click()
  await expect(page.getByText('Verify your email to continue')).toBeVisible()
  await button(page, 'Resend verification email').click()
  await expect(page.getByText('Verification email sent')).toBeVisible()
})

test('reset request, change email, confirmation, invalid and expired codes', async ({ page }, info) => {
  await page.goto('/u/login')
  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await button(page, 'Send reset link').click()
  await expect(alert(page)).toHaveText('Enter a valid email address.')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await button(page, 'Send reset link').click()
  await expect(page.getByRole('heading', { name: 'Reset link sent' })).toBeVisible()
  await button(page, 'Try a different email').click()
  await page.getByRole('link', { name: 'Back to sign in' }).click()
  await expect(page).toHaveURL(/\/u\/login$/)
  await page.goto('/?mode=resetPassword&oobCode=test')
  await expect(page.getByRole('link', { name: 'Request a new reset link' })).toHaveAttribute(
    'href',
    '/u/resetpassword',
  )
  await page.getByLabel('New password', { exact: true }).fill(password)
  await page.getByLabel('Confirm new password').fill('wrong')
  await button(page, 'Update password').click()
  await expect(alert(page)).toHaveText('Passwords do not match.')
  await page.getByLabel('Confirm new password').fill(password)
  await page.route(
    '**/accounts:resetPassword*',
    (route) => route.fulfill({ status: 400, json: { error: { message: 'EXPIRED_OOB_CODE' } } }),
    { times: 1 },
  )
  await button(page, 'Update password').click()
  await expect(alert(page)).toContainText('expired')
  await button(page, 'Update password').click()
  await expect(page.getByRole('heading', { name: 'Password updated' })).toBeVisible()
  await shot(page, info, 'account-reset')
  await main(page).getByRole('link', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/u\/login$/)
})

test('welcome links and dismissal metadata', async ({ page }, info) => {
  await signIn(page)
  await page.goto('/u/welcome')
  for (const href of ['/explore', '/submit', '/arc/createArc']) {
    await expect(main(page).locator('a[href="' + href + '"]')).toBeVisible()
  }
  await shot(page, info, 'account-welcome')
  await page.route('**/fe-metadata/', (route) => route.fulfill({ json: { show_welcome_form: 'false' } }))
  const request = page.waitForRequest('**/fe-metadata/')
  await button(page, 'Continue to Alphy').click()
  expect((await request).postDataJSON()).toEqual({ show_welcome_form: 'false' })
  await expect(page).toHaveURL(/:\d+\/$/)
})

test('credit breakdown, billing link, theme keyboard controls and sign out', async ({ page }, info) => {
  await page.route('**/payments/status*', (route) =>
    route.fulfill({
      json: {
        current_tier: 'premium',
        customer_id: 'test',
        rem_mins_sub_credits: [85, 300],
        canceled_at_period_end: true,
      },
    }),
  )
  await signIn(page)
  await expect(main(page).getByText('385 min')).toBeVisible()
  await expect(main(page).getByText('Ends after this billing period')).toBeVisible()
  await expect(main(page).getByRole('link', { name: 'Manage billing' })).toHaveAttribute(
    'href',
    /^https:\/\/billing\.stripe\.com\//,
  )
  await expect(main(page).getByRole('link', { name: 'Reset password' })).toHaveAttribute(
    'href',
    '/u/resetpassword',
  )
  await main(page).getByText('Light', { exact: true }).click()
  const light = page.getByRole('radio', { name: 'Light' })
  await expect(light).toBeChecked()
  await light.press('ArrowRight')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked()
  await shot(page, info, 'account-dark')
  await main(page).getByText('System', { exact: true }).click()
  await expect(page.locator('html')).toHaveClass(/light/)
  await main(page).getByRole('link', { name: 'Add credits' }).click()
  await expect(page).toHaveURL(/\/plans$/)
  await page.goBack()
  await main(page).getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/:\d+\/$/)
  await page.goto('/account')
  await expect(page.getByText('Sign in to view your account')).toBeVisible()
})

test('unavailable balance recovers without showing zero', async ({ page }) => {
  await page.route(
    '**/payments/status*',
    (route) => route.fulfill({ status: 503, json: { detail: 'Offline' } }),
    { times: 2 },
  )
  await signIn(page)
  await expect(alert(page)).toContainText('Balance unavailable')
  await button(page, 'Try again').click()
  await expect(main(page).getByText('Total available')).toBeVisible()
})

test('transparent Outcome Packs show upfront USD prices, refund SLA, preserved choice and checkout retry', async ({
  page,
}, info) => {
  await page.goto('/plans')
  await expect(main(page).getByText('$0', { exact: true })).toBeVisible()
  await expect(main(page).getByText('$5', { exact: true })).toBeVisible()
  await expect(main(page).getByText(/^10 hours of/)).toBeVisible()
  await expect(main(page).getByText('$19', { exact: true })).toBeVisible()
  await expect(main(page).getByText('$49', { exact: true })).toBeVisible()
  await expect(main(page).getByText(/100% Auto-Refund Guarantee/i)).toBeVisible()
  await expect(main(page).getByText(/price at checkout/i)).toHaveCount(0)
  await expect(main(page).getByText(/Check the monthly/i)).toHaveCount(0)
  await shot(page, info, 'account-plans')

  await button(page, 'Sign in · $49 USD').click()
  await login(page)
  await expect(page).toHaveURL(/\/plans\?pack=operator$/)
  await page.route(
    '**/payments/v2/credit*',
    (route) => route.fulfill({ status: 503, json: { detail: 'Payments unavailable' } }),
    { times: 1 },
  )
  await button(page, 'Buy Operator Pack · $49').click()
  await expect(page.getByText('Checkout failed')).toBeVisible()
  await expect(button(page, 'Buy Operator Pack · $49')).toBeEnabled()

  await page.route('**/payments/v2/credit*', (route) =>
    route.fulfill({ json: { url: '/plans/checkout/success' } }),
  )
  const checkout = page.waitForRequest('**/payments/v2/credit?quantity=1&pack_id=operator')
  const refresh = page.waitForRequest('**/payments/status?force_refresh=true')
  await button(page, 'Buy Operator Pack · $49').click()
  expect((await checkout).method()).toBe('POST')
  await refresh
  await expect(page.getByText('Available balance')).toBeVisible()
  await page.route('**/payments/status*', (route) => route.fulfill({ status: 503, json: {} }), {
    times: 1,
  })
  await button(page, 'Refresh balance').click()
  await expect(alert(page)).toContainText('Could not update')
  await button(page, 'Refresh balance').click()
  await expect(page.getByText('Available balance')).toBeVisible()
  await expect(main(page).getByRole('link', { name: 'My library' })).toHaveAttribute('href', '/myhub')
  await main(page).getByRole('link', { name: 'Submit a recording' }).click()
  await expect(page).toHaveURL(/\/submit$/)
})

test('Starter Pack checkout sends the starter pack', async ({ page }) => {
  await page.goto('/plans')
  await button(page, 'Sign in · $5 USD').click()
  await login(page)
  await expect(page).toHaveURL(/\/plans\?pack=starter$/)
  await page.route('**/payments/v2/credit*', (route) =>
    route.fulfill({ json: { url: '/plans/checkout/success' } }),
  )
  const request = page.waitForRequest('**/payments/v2/credit?quantity=1&pack_id=starter')
  await button(page, 'Buy Starter Pack · $5').click()
  expect((await request).method()).toBe('POST')
})

test('Builder Pack checkout redirect preserves pack selection after sign-in', async ({ page }) => {
  await page.goto('/plans')
  await button(page, 'Sign in · $19 USD').click()
  await login(page)
  await expect(page).toHaveURL(/\/plans\?pack=builder$/)
  await page.route('**/payments/v2/credit*', (route) =>
    route.fulfill({ json: { url: '/plans/checkout/success' } }),
  )
  const request = page.waitForRequest('**/payments/v2/credit?quantity=1&pack_id=builder')
  await button(page, 'Buy Builder Pack · $19').click()
  expect((await request).method()).toBe('POST')
  await expect(page).toHaveURL(/\/plans\/checkout\/success$/)
})

test('clear prefilled media link, detect platforms, open free summary', async ({ page }, info) => {
  await signIn(page)
  await page.goto(submit)
  const input = page.getByLabel('Media URL')
  await expect(input).toHaveValue(source)
  await input.clear()
  await expect(button(page, 'Transcribe and summarize')).toBeDisabled()
  await expect(input).toHaveValue('')
  await input.fill('https://unrecognized.test')
  await button(page, 'Transcribe and summarize').click()
  await expect(alert(page)).toContainText('Unsupported link')
  for (const [url, name] of [
    ['https://x.com/i/status/123', 'X Video'],
    ['https://x.com/i/spaces/abcdefghi', 'X Spaces'],
    ['https://twitch.tv/videos/123', 'Twitch'],
    ['https://podcasts.apple.com/podcast/id123?i=456', 'Apple Podcasts'],
    [source, 'YouTube'],
  ]) {
    await input.fill(url)
    await expect(main(page).getByText(name, { exact: true })).toBeVisible()
  }
  await expect(main(page).getByRole('link', { name: 'Open summary' })).toBeVisible()
  await expect(button(page, 'Transcribe and summarize')).toHaveCount(0)
  await shot(page, info, 'account-submit')
  await main(page).getByRole('link', { name: 'Open summary' }).click()
  await expect(page).toHaveURL(/\/yt\/abcdefghijk$/)
})

test('lookup outage, retry, credit limit, submit canonical URL', async ({ page }) => {
  await signIn(page)
  await page.goto('/submit')
  await page.route('**/sources/yt/01234567890', (route) => route.fulfill({ status: 503, json: {} }), {
    times: 1,
  })
  await page.getByLabel('Media URL').fill('https://youtu.be/01234567890')
  await expect(alert(page)).toContainText('Could not check the archive')
  await button(page, 'Try again').click()
  await page.route(
    '**/sources/',
    (route) => route.fulfill({ status: 402, json: { detail: 'Not enough minutes' } }),
    { times: 1 },
  )
  await button(page, 'Transcribe and summarize').click()
  await expect(alert(page).getByRole('link', { name: 'Add credits' })).toHaveAttribute('href', '/plans')
  await page.route('**/sources/', (route) =>
    route.fulfill({ json: { source_id: 'abcdefghijk', source_type: 'yt' } }),
  )
  const request = page.waitForRequest('**/sources/')
  await button(page, 'Transcribe and summarize').click()
  expect((await request).postDataJSON()).toEqual({ url: 'https://www.youtube.com/watch?v=01234567890' })
  await expect(page).toHaveURL(/\/yt\/abcdefghijk$/)
})

test('dropzone validation, duration, privacy, cancellation and successful upload', async ({
  page,
}, info) => {
  await signIn(page)
  await page.goto('/submit')
  await page.getByRole('tab', { name: 'Upload Audio' }).click()
  const file = page.locator('input[type=file]')
  const send = button(page, 'Upload and transcribe')
  await expect(send).toBeDisabled()
  await file.setInputFiles({ name: 'book.txt', mimeType: 'text/plain', buffer: Buffer.from('text') })
  await expect(alert(page)).toContainText('Unsupported format')
  await file.setInputFiles({ name: 'empty.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(0) })
  await expect(alert(page)).toContainText('empty')
  const drop = page.getByRole('button', { name: /Drop an audio/ })
  const dataTransfer = await page.evaluateHandle(() => {
    const dt = new DataTransfer()
    const large = new File(['sample'], 'oversize.wav')
    Object.defineProperty(large, 'size', { value: 501 * 1024 * 1024 })
    dt.items.add(large)
    return dt
  })
  await drop.dispatchEvent('dragover', { dataTransfer })
  await drop.dispatchEvent('drop', { dataTransfer })
  await expect(alert(page)).toContainText('500 MB')
  // A second of 8 kHz unsigned PCM silence, including the WAV header.
  const wav = Buffer.concat([
    Buffer.from(
      '52494646641f000057415645666d74201000000001000100401f0000401f00000100080064617461401f0000',
      'hex',
    ),
    Buffer.alloc(8000, 128),
  ])
  const recording = { name: 'Field notes.wav', mimeType: 'audio/wav', buffer: wav }
  const chooser = page.waitForEvent('filechooser')
  await drop.press('Enter')
  await (await chooser).setFiles(recording)
  await expect(page.getByText('~1 min credit')).toBeVisible()
  const visibility = page.getByRole('switch', { name: 'Make transcript public' })
  await expect(visibility).not.toBeChecked()
  await visibility.click()
  await expect(visibility).toBeChecked()
  await page.getByRole('tab', { name: 'Paste Link' }).click()
  await page.getByRole('tab', { name: 'Upload Audio' }).click()
  await expect(page.getByText('Field notes.wav')).toBeVisible()
  await button(page, 'Remove selected audio file').click()
  await expect(visibility).not.toBeChecked()
  await file.setInputFiles(recording)
  await expect(page.getByText('~1 min credit')).toBeVisible()
  await shot(page, info, 'account-upload')
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(
    '**/sources/upload*',
    async (route) => {
      await pending
      await route.abort()
    },
    { times: 1 },
  )
  const upload = page.waitForRequest('**/sources/upload?is_public=false')
  await send.click()
  expect((await upload).headers()['content-type']).toContain('multipart/form-data')
  await expect(page.getByRole('progressbar')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Paste Link' })).toBeDisabled()
  await button(page, 'Cancel').click()
  release()
  await expect(page.getByText('Upload canceled')).toBeVisible()
  await page.route(
    '**/sources/upload*',
    (route) => route.fulfill({ status: 402, json: { detail: 'Not enough credits' } }),
    { times: 1 },
  )
  await send.click()
  await expect(alert(page)).toContainText('Not enough credits')
  await visibility.click()
  await page.route('**/sources/upload*', (route) =>
    route.fulfill({ json: { source_type: 'up', source_id: 'abcdefghijk' } }),
  )
  const shared = page.waitForRequest('**/sources/upload?is_public=true')
  await send.click()
  expect((await shared).method()).toBe('POST')
  await expect(page).toHaveURL(/\/up\/abcdefghijk$/)
})

test('social buttons report offline errors and release email sign-in', async ({ page }) => {
  for (const [path, provider, submit] of [
    ['/u/login', 'Google', 'Sign in'],
    ['/u/register', 'X', 'Create account'],
  ]) {
    await page.goto(path)
    await button(page, provider).click()
    await expect(alert(page)).toBeVisible()
    await expect(button(page, submit)).toBeEnabled()
  }
})

test('email verification callback sends the user to welcome', async ({ page }) => {
  await page.goto('/?mode=verifyEmail&oobCode=qa-code')
  await expect(page).toHaveURL(/\/u\/welcome\?verified=1$/)
  await main(page)
    .getByRole('link', { name: /Explore archive/ })
    .click()
  await expect(page).toHaveURL(/\/explore$/)
})

test('welcome shortcuts enter the submission and Arc workflows', async ({ page }) => {
  await signIn(page)
  await page.route('**/fe-metadata/', (route) => route.fulfill({ json: { show_welcome_form: 'false' } }))
  for (const href of ['/submit', '/arc/createArc']) {
    await page.goto('/u/welcome')
    await main(page)
      .locator('a[href="' + href + '"]')
      .click()
    await expect(page).toHaveURL(new URL(href, page.url()).href)
  }
})
