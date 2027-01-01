import { type Page } from '@playwright/test'
import { expect, shot, signIn, test } from './fixtures'

const search = (page: Page) => page.getByRole('textbox', { name: 'Search archive' })
const goal = (page: Page) =>
  page.getByRole('textbox', { name: 'What are you trying to figure out or build?' })
const memory = /How memory shapes/
const known = 'https://youtu.be/abcdefghijk'

test('discover archive', async ({ page }, info) => {
  await page.goto('/')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: memory })).toBeVisible()
  await expect(main.getByText('420 recordings are open to read.')).toBeVisible()
  await expect(main.getByRole('link', { name: 'All Arcs' })).toHaveAttribute('href', '/explore?tab=arcs')
  const platforms = main.getByRole('region', { name: 'Browse by platform' })
  for (const type of ['yt', 'sp', 'tw', 'ap', 'x']) {
    await expect(platforms.locator('a[href*="type=' + type + '&"]')).toBeVisible()
  }
  await expect(platforms.getByRole('link', { name: 'Audio files' })).toHaveAttribute('href', '/submit')
  await shot(page, info, 'discover')
  await main.getByRole('link', { name: memory }).click()
  await expect(page).toHaveURL(/\/yt\/abcdefghijk$/)
  await page.goBack()
  await main.getByRole('link', { name: /Memory and perception/ }).click()
  await expect(page).toHaveURL(/\/arc\/memory$/)
  await page.goBack()
  await main.getByRole('link', { name: 'Explore all' }).click()
  await expect(page).toHaveURL(/explore\?tab=sources/)
})

test('search by phrase, jump to a spoken passage, return, and clear', async ({ page }, info) => {
  await page.goto('/explore?tab=moments')
  await expect(page.getByRole('tab', { name: 'Moments' })).toHaveCount(0)
  const input = search(page)
  await input.fill('  memory ')
  await input.press('Enter')
  await expect(page).toHaveURL(/explore\?q=memory/)
  await expect(page.locator('blockquote mark')).toHaveCount(3)
  await shot(page, info, 'unified-search')
  await page.getByRole('link', { name: /in an instant/ }).click()
  await expect(page).toHaveURL(/\/yt\/abcdefghijk\?t=65$/)
  await page.goBack()
  await page.getByRole('button', { name: 'Clear search', exact: true }).click()
  await expect(input).toBeFocused()
  await input.fill('Climate')
  await input.press('Enter')
  await expect(page.getByRole('status')).toHaveText('No matches found.')
  await page.getByRole('button', { name: 'Clear search and filters' }).click()
  await expect(input).toHaveValue('')
})

test('link lookup handles immediate Enter, missing recordings, failed checks and clear', async ({
  page,
}, info) => {
  await page.goto('/')
  await goal(page).fill(known)
  await goal(page).press('Enter')
  await expect(page).toHaveURL(/\/yt\/abcdefghijk$/)
  await page.goto('/explore')
  const input = search(page)
  await input.fill('https://youtu.be/unavailable')
  await expect(page.getByText(/Could not check the archive/)).toBeVisible()
  await page.getByRole('button', { name: 'Clear search', exact: true }).click()
  await input.fill('https://youtu.be/zzz12345678')
  await expect(page.getByText(/new to Alphy/)).toBeVisible()
  await shot(page, info, 'new-link')
  await page.getByRole('button', { name: 'Submit link' }).click()
  await expect(page).toHaveURL(/submit\?url=.*zzz12345678/)
})

test('filter by platform and language, go back, clear and search collections', async ({
  page,
}, info) => {
  await page.goto('/explore')
  await expect(page.getByRole('article')).toHaveCount(4)
  const platforms = page.getByRole('group', { name: 'Filter by platform' })
  await page.getByRole('button', { name: 'See all from X Spaces' }).click()
  await expect(page).toHaveURL(/type=sp/)
  await expect(page.getByRole('article')).toHaveCount(1)
  await platforms.getByRole('button', { name: 'YouTube' }).click()
  await expect(platforms.getByRole('button', { name: 'YouTube' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('article')).toHaveCount(2)
  await page.getByRole('combobox', { name: 'Filter by language' }).click()
  await expect(page.getByRole('option').nth(1)).toHaveText('English')
  await expect(page.getByRole('option').nth(2)).toHaveText('中文')
  await page.getByRole('option', { name: 'Türkçe' }).click()
  await expect(page.getByRole('status')).toHaveText('No matches found.')
  await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0)
  await expect(page).toHaveURL(/type=yt&lang=tr/)
  await page.goBack()
  await expect(page.getByRole('article')).toHaveCount(2)
  await page.getByRole('button', { name: 'Clear filters and search' }).click()
  await expect(page.getByRole('article')).toHaveCount(4)
  await shot(page, info, 'explore')
  await page.getByRole('tab', { name: 'Arcs' }).click()
  await expect(page.getByText('12 recordings')).toBeVisible()
  await expect(page.getByText('1 recording', { exact: true })).toBeVisible()
  await expect(page.getByText('Life below the surface.')).toBeVisible()
  await search(page).fill('Ocean')
  await expect(page).toHaveURL(/q=Ocean/)
  await expect(page.getByRole('main').getByRole('link', { name: /Memory and perception/ })).toHaveCount(
    0,
  )
  await expect(page.getByRole('main').getByRole('link', { name: /Ocean science/ })).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'New Arc' }).click()
  await expect(page).toHaveURL(/createArc$/)
})

test('recover from an outage, then load the rest of a filtered list', async ({ page }) => {
  let first = true
  await page.route('**/sources/?*', (route) => {
    if (first) {
      first = false
      return route.fulfill({ status: 503, json: { detail: 'Offline' } })
    }
    const query = new URL(route.request().url()).searchParams
    expect(query.get('source_type')).toBe('yt')
    const rows =
      query.get('offset') === '0'
        ? Array.from({ length: 24 }, (_, i) => ({
            source_type: 'yt',
            source_id: String(i),
            title: 'Show ' + i,
          }))
        : [{ source_type: 'yt', source_id: 'abcdefghijk', title: 'Later result' }]
    return route.fulfill({ json: rows })
  })
  await page.goto('/explore?type=yt')
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByRole('button', { name: 'Load more' }).click()
  await expect(page.getByRole('link', { name: 'Later result' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0)
})

test('retry unified search after an outage and page through spoken passage matches', async ({
  page,
}) => {
  let status = 503
  await page.route('**/sources/?*', (route) => {
    const query = new URL(route.request().url()).searchParams
    if (query.get('q') !== 'memory') return route.fallback()
    if (status) return route.fulfill({ status, json: { detail: 'Offline' } })
    const offset = Number(query.get('offset') || '0')
    const rows =
      offset === 0
        ? Array.from({ length: 24 }, (_, i) => ({
            source_type: 'yt',
            source_id: 'ep-' + i,
            title: 'Talk ' + i,
            matched_passages: i === 0 ? [{ start: 0, end: 8, text: 'Memory and sound' }] : [],
          }))
        : [
            {
              source_type: 'yt',
              source_id: 'abcdefghijk',
              title: 'Talk 24',
              matched_passages: [{ start: 10, end: 18, text: 'Memory and sound' }],
            },
          ]
    return route.fulfill({ json: rows })
  })
  await page.goto('/explore?q=memory')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  status = 0
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByRole('button', { name: 'Load more' }).click()
  await expect(page.locator('blockquote')).toHaveCount(2)
  await expect(page.locator('a[href$="?t=0"]')).toBeVisible()
})

test('palette keyboard, close, no matches, summary and moment results, URLs and theme', async ({
  page,
}, info) => {
  await page.goto('/')
  const open = page.getByRole('button', { name: 'Search or paste URL' })
  await open.click()
  const dialog = page.getByRole('dialog')
  const input = dialog.getByRole('combobox')
  await expect(input).toBeFocused()
  await expect(dialog.getByRole('option')).toHaveCount(9)
  await input.press('Escape')
  await expect(dialog).toBeHidden()
  await page.keyboard.press('Control+k')
  await input.fill('does-not-exist')
  await expect(dialog.getByText(/No matching/)).toBeVisible()
  await input.fill('memory')
  await expect(dialog.getByText('The Mind Lab')).toBeVisible()
  await shot(page, info, 'palette')
  await dialog.getByRole('option', { name: /in an instant/ }).click()
  await expect(page).toHaveURL(/\?t=65$/)
  await open.click()
  await input.fill(known)
  await dialog.getByText('Open summary').click()
  await expect(page).toHaveURL(/abcdefghijk$/)
  await open.click()
  await input.fill('toggle theme')
  await input.press('Enter')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.goto('/')
  await open.click()
  await input.press('ArrowDown')
  await input.press('Enter')
  await expect(page).toHaveURL(/\/explore$/)
})

test('theme persists, navigation is accessible and works at both widths', async ({
  page,
  isMobile,
}, info) => {
  await page.goto('/')
  // The footer moves until the streamed sections are in place.
  const recent = page.getByRole('heading', { name: /Recently added/ })
  await expect(recent).toBeVisible()
  const theme = page.getByRole('button', { name: 'Switch theme' })
  await theme.click()
  await page.getByRole('menuitem', { name: 'Dark' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(recent).toBeVisible()
  await shot(page, info, 'dark-home')
  await theme.click()
  await page.getByRole('menuitem', { name: 'System' }).click()
  await expect(page.locator('html')).toHaveClass(/light/)
  if (isMobile) {
    const menu = page.getByRole('button', { name: 'Open navigation menu' })
    await menu.click()
    await shot(page, info, 'navigation')
    await page.keyboard.press('Escape')
    await expect(menu).toBeFocused()
    await menu.click()
  }
  const nav = page.getByRole('navigation', { name: 'Main' })
  for (const [name, path] of Object.entries({
    Explore: '/explore',
    Arcs: '/explore?tab=arcs',
    'My Library': '/myhub',
    Plans: '/plans',
  })) {
    await expect(nav.getByRole('link', { name })).toHaveAttribute('href', path)
  }
  await nav.getByRole('link', { name: 'Arcs' }).click()
  await expect(page).toHaveURL(/\/explore\?tab=arcs$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('guest menu, FAQ, support, privacy and 404 recovery', async ({ page, isMobile }, info) => {
  await page.goto('/')
  async function openInfo(name: string) {
    if (isMobile) {
      await page.getByRole('button', { name: 'Open navigation menu' }).click()
      await page.getByRole('dialog').getByRole('link', { name }).click()
    } else {
      await page.getByRole('contentinfo').getByRole('link', { name }).click()
    }
  }
  await openInfo('About')
  await expect(page).toHaveURL(/\/about$/)
  const faq = page.getByRole('region', { name: 'FAQ' }).getByRole('button')
  await expect(faq).toHaveCount(5)
  for (const button of await faq.all()) {
    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'false')
  }
  await page.evaluate(() => scrollTo(0, 0))
  await shot(page, info, 'about')
  await openInfo('Privacy')
  await expect(page).toHaveURL(/privacypolicy/)
  await expect(page.getByRole('link', { name: 'support@alphy.app' })).toHaveAttribute(
    'href',
    'mailto:support@alphy.app',
  )
  await shot(page, info, 'privacy')
  await page.goto('/yt/missing')
  await expect(page.getByText('Page not found')).toBeVisible()
  await shot(page, info, 'not-found')
  await page.getByRole('link', { name: 'Go to Discover' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('signed-in menu, balance, account and sign out', async ({ page, isMobile }) => {
  await signIn(page)
  const menu = page.getByRole('button', { name: 'Open navigation menu' })
  if (isMobile) await menu.click()
  await page.getByRole('link', { name: 'Credits 120 min remaining' }).click()
  await expect(page).toHaveURL(/\/plans$/)
  if (isMobile) await menu.click()
  else await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole(isMobile ? 'link' : 'menuitem', { name: 'Account', exact: true }).click()
  await expect(page).toHaveURL(/\/account$/)
  if (isMobile) {
    await menu.click()
    await page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).click()
  } else {
    await page.getByRole('button', { name: 'Account menu' }).click()
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
  }
  await expect(page).toHaveURL(/\/$/)
})

test('open every navigation command and return focus after closing search', async ({ page }) => {
  await page.goto('/')
  const open = page.getByRole('button', { name: 'Search or paste URL' })
  const dialog = page.getByRole('dialog')
  await open.click()
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
  for (const [label, path] of Object.entries({
    'Submit & Upload': '/submit',
    'My Library': '/myhub',
    'Studio History': '/history',
    'Create New Arc': '/arc/createArc',
    'Plans & Credits': '/plans',
    Account: '/account',
    Explore: '/explore',
    Discover: '/',
  })) {
    await open.click()
    await dialog.getByRole('option', { name: label, exact: true }).click()
    await expect(page).toHaveURL(path)
  }
  await page.keyboard.press('/')
  await dialog.getByRole('combobox').fill('The Mind Lab')
  await dialog.getByRole('option', { name: /The Mind Lab/ }).click()
  await expect(page).toHaveURL('/yt/abcdefghijk')
})

test('public pages return readable HTML and failed covers recover', async ({ request, page }) => {
  const html = await (await request.get('/yt/abcdefghijk')).text()
  expect(html).toContain('The stories we keep')
  expect(html).toContain('Think of your first kitchen')
  expect(html).toContain('application/ld+json')
  const privateHtml = await (await request.get('/up/abcdefghijk')).text()
  expect(privateHtml).toContain('noindex')
  expect(privateHtml).not.toContain('The stories we keep')
  const map = await (await request.get('/sitemap.xml')).text()
  expect(map).toContain('/arc/memory')
  expect(map).not.toContain('/up/')
  await page.route('**/playlists/?*', (route) =>
    route.fulfill({
      json: [
        {
          uid: 'expired',
          name: 'Expired cover',
          thumbnail_url: 'https://example.test/missing.jpg',
        },
      ],
    }),
  )
  await page.goto('/explore?tab=arcs')
  const image = page.locator('main a[href="/arc/expired"] img')
  await image.scrollIntoViewIfNeeded()
  await expect
    .poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
})

test('switch the palette to a missing recording and submit it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Search or paste URL' }).click()
  const dialog = page.getByRole('dialog')
  const input = dialog.getByRole('combobox')
  await input.fill(known)
  await expect(dialog.getByText('Open summary')).toBeVisible()
  await input.fill('https://youtu.be/zzz12345678')
  await dialog.getByText('Submit link').click()
  await expect(page).toHaveURL(/submit\?url=.*zzz12345678/)
})
