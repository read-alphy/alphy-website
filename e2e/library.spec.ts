import type { Page, TestInfo } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { test, expect, signIn, shot } from './fixtures'

// A viewport capture keeps the sticky save bar and modal at their on-screen positions.
async function viewportShot(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  const path = info.outputPath(name + '.png')
  await page.screenshot({ path, animations: 'disabled' })
  await info.attach(name, { path, contentType: 'image/png' })
}

const source = 'How memory shapes the stories we tell'
const citation = {
  source_type: 'yt',
  source_id: 'abcdefghijk',
  start: 65,
  text: 'The whistle of a train.',
}
const arc = '/arc/memory'
const edit = '/arc/editArc/memory'
const memory = 'Memory and perception'

test('guest gates preserve the return path, including the requested tab', async ({ page }) => {
  for (const path of ['/myhub?tab=uploads', '/arc/createArc', edit, '/history']) {
    await page.goto(path)
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { name: /Sign in to/ })).toBeVisible()
    await expect(main.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/u/login?next=' + encodeURIComponent(path),
    )
    await expect(main.getByRole('link', { name: 'Create account' })).toHaveAttribute(
      'href',
      '/u/register?next=' + encodeURIComponent(path),
    )
  }
})

test('public Arc supports suggestion, citation, copy, retry, stop, clear and episode navigation', async ({
  page,
  context,
}, info) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const requests: unknown[] = []
  await page.routeWebSocket('**/ws/question', (ws) =>
    ws.onMessage((raw) => {
      requests.push(JSON.parse(raw.toString()))
      if (requests.length === 2) return
      ws.send(JSON.stringify({ sources: [citation] }))
      ws.send(JSON.stringify({ a: 'Sounds can bring back memories [1].' }))
      void ws.close({ code: 1000 })
    }),
  )
  await page.goto(arc)
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: memory })).toBeVisible()
  await expect(main.getByRole('link', { name: 'Edit' })).toHaveCount(0)
  await main.getByRole('button', { name: 'Share' }).click()
  await expect(page.getByText('Arc link copied')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(page.url())
  const filter = main.getByLabel('Filter included episodes')
  await filter.fill('Field Notes')
  await expect(main.getByText(source)).toHaveCount(0)
  await filter.fill('absent')
  await expect(main.getByText('No matching episodes.')).toBeVisible()
  await filter.fill('')
  await main.getByRole('button', { name: 'How does memory work?' }).click()
  await expect(main.getByText(/Sounds can bring/)).toBeVisible()
  expect(requests[0]).toMatchObject({ question: 'How does memory work?', arc_id: 'memory' })
  await main.locator('a[href^="#cite-"]').click()
  const passage = main.locator('a[href="/yt/abcdefghijk?t=65"]')
  await expect(passage).toBeFocused()
  await expect(passage).toContainText(source)
  await expect(passage).toContainText('01:05')
  await main.getByLabel('Copy answer').click()
  await expect(page.getByText('Answer copied')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/Sounds can bring/)
  await main.getByLabel('Retry question').click()
  await expect.poll(() => requests.length).toBe(2)
  await main.getByRole('button', { name: 'Stop' }).click()
  await expect(main.getByText('Generation stopped.')).toBeVisible()
  await main.getByRole('button', { name: 'Clear' }).click()
  await expect(main.getByRole('article')).toHaveCount(0)
  const ask = main.getByLabel('Ask about these episodes…')
  await ask.fill('How does sound')
  await ask.press('Shift+Enter')
  await ask.pressSequentially('affect recall?')
  await ask.press('Enter')
  await expect(passage).toBeVisible()
  await expect(page.getByRole('button', { name: 'Dismiss notification' })).toHaveCount(0)
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot(page, info, 'library-public-arc')
  await passage.click()
  await expect(page).toHaveURL(/\/yt\/abcdefghijk\?t=65$/)
  await page.goto(arc)
  await main.getByRole('link', { name: new RegExp(source) }).click()
  await expect(page).toHaveURL(/\/yt\/abcdefghijk$/)
})

test.describe('signed-in library', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page)
  })

  test('tabs, back, keyboard, filtering, private uploads, media and Arc links', async ({
    page,
  }, info) => {
    await page.goto('/myhub')
    const main = page.getByRole('main')
    const filter = main.getByRole('searchbox')
    await expect(main.getByText(source)).toBeVisible()
    const covers = main.locator('article img')
    await expect(covers).toHaveCount(6)
    await covers.evaluateAll((images) =>
      Promise.all(images.map((image) => (image as HTMLImageElement).decode())),
    )
    await shot(page, info, 'library-submissions')
    await filter.fill('absent')
    await main.getByRole('button', { name: 'Clear filter' }).click()
    await expect(filter).toHaveValue('')
    await filter.fill('Mind Lab')
    await expect(main.getByText('1 of 6 items')).toBeVisible()
    await main.getByRole('tab', { name: /^(Links|Submissions)$/ }).press('ArrowRight')
    await expect(page).toHaveURL(/tab=uploads/)
    await expect(main.locator('a[href="/up/abcdefghijk"]')).toBeVisible()
    await expect(filter).toHaveValue('')
    await main.getByRole('tab', { name: /^(Saved|Bookmarks)$/ }).click()
    await expect(main.getByText(source)).toBeVisible()
    await main.getByRole('tab', { name: 'Arcs' }).click()
    await expect(main.getByText(memory)).toBeVisible()
    await page.goBack()
    await expect(main.getByRole('tab', { name: /^(Saved|Bookmarks)$/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await main.getByRole('tab', { name: 'Arcs' }).click()
    await expect(main.getByRole('tabpanel', { name: 'Arcs' })).toBeVisible()
    await filter.fill('senses')
    await expect(main.getByText('1 of 3 items')).toBeVisible()
    await main.getByText(memory).click()
    await expect(page).toHaveURL(/\/arc\/memory$/)
    await page.goto('/myhub')
    await main.getByRole('link', { name: 'Submit media' }).click()
    await expect(page).toHaveURL(/\/submit$/)
    await page.goto('/myhub')
    await main.getByRole('link', { name: 'New Arc' }).click()
    await expect(page).toHaveURL(/\/arc\/createArc$/)
  })

  test('library empty state, service error, retry and paginated results even with active filter', async ({
    page,
  }) => {
    let failed = false
    await page.route('**/sources/?**', (route) => {
      const p = new URL(route.request().url()).searchParams
      if (p.get('only_my') === 'bookmarks') return route.fulfill({ json: [] })
      if (!failed) {
        failed = true
        return route.fulfill({ status: 503, json: { detail: 'Offline' } })
      }
      const offset = Number(p.get('offset'))
      return route.fulfill({
        json: Array.from({ length: offset ? 1 : 24 }, (_, i) => ({
          source_type: 'yt',
          source_id: String(i + offset),
          title: 'Episode ' + (i + offset),
          thumbnail: '/covers/0.svg',
        })),
      })
    })
    await page.goto('/myhub')
    const main = page.getByRole('main')
    await main.getByRole('button', { name: 'Try again' }).click()
    await main.getByRole('searchbox').fill('24')
    await main.getByRole('button', { name: 'Load more' }).click()
    await expect(main.getByRole('link', { name: 'Episode 24' })).toBeVisible()
    await main.getByRole('tab', { name: /^(Saved|Bookmarks)$/ }).click()
    await expect(main.getByText('No bookmarks yet')).toBeVisible()
    await main.getByRole('link', { name: 'Explore archive' }).click()
    await expect(page).toHaveURL(/\/explore$/)
  })

  test('library chat sends the selected scope, uses REST fallback and recovers from errors', async ({
    page,
  }, info) => {
    const payloads: unknown[] = []
    await page.routeWebSocket('**/ws/question', (ws) =>
      ws.onMessage((raw) => {
        payloads.push(JSON.parse(raw.toString()))
        ws.send(JSON.stringify({ error: 'Stream interrupted' }))
      }),
    )
    let count = 0
    await page.route('**/playlists/my/question?**', (route) => {
      expect(route.request().postData()).toEqual('What changed?')
      expect(route.request().url()).toContain('include_bookmarks=false')
      if (!count++) return route.fulfill({ status: 503, json: { detail: 'No connection' } })
      return route.fulfill({ json: { answer: 'A sound triggered recall [1].', sources: [citation] } })
    })
    await page.goto('/myhub?tab=ask')
    const main = page.getByRole('main')
    await main.getByRole('switch', { name: 'Include bookmarks' }).click()
    await main.getByRole('textbox').fill('What changed?')
    await main.getByRole('button', { name: 'Ask', exact: true }).click()
    await expect(main.getByRole('alert')).toContainText('No connection')
    expect(payloads[0]).toMatchObject({
      my_works: { include_bookmarks: false },
      id_token: expect.any(String),
    })
    await main.getByRole('button', { name: 'Retry', exact: true }).click()
    await expect(main.getByText(/A sound triggered/)).toBeVisible()
    await main.getByRole('tab', { name: 'Uploads' }).click()
    await expect(main.getByText(source)).toBeVisible()
    await main.getByRole('tab', { name: /^Ask( Library)?$/ }).click()
    await expect(main.getByText(/A sound triggered/)).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 0))
    await shot(page, info, 'library-chat-recovery')
  })

  test('create validates fields, searches, selects, reorders, removes, adds by link and saves the ordered payload', async ({
    page,
  }, info) => {
    let submitted: unknown
    let attempt = 0
    await page.route('**/playlists/', (route) => {
      if (route.request().method() !== 'POST') return route.fallback()
      submitted = route.request().postDataJSON()
      return route.fulfill({ json: { uid: 'memory' } })
    })
    await page.route('**/sources/', (route) => {
      if (route.request().method() !== 'POST') return route.fallback()
      if (!attempt++) return route.fulfill({ status: 400, json: { detail: 'Could not process URL' } })
      return route.fulfill({
        json: { source_type: 'yt', source_id: 'lmnopqrstuv', title: 'Ocean research' },
      })
    })
    await page.goto('/arc/createArc')
    const main = page.getByRole('main')
    const submit = main.getByRole('button', { name: 'Create Arc' })
    await submit.click()
    await expect(main.getByRole('alert')).toContainText('at least 2')
    await main.getByLabel('Name', { exact: true }).fill('Recall')
    await main.getByLabel('Description').fill('Sounds and stories')
    await submit.click()
    await expect(main.getByRole('alert')).toContainText('Add at least one')
    await main.getByRole('switch', { name: 'Public Arc' }).click()
    const search = main.getByLabel('Search archive')
    await search.fill('nothing matches')
    await search.press('Enter')
    await expect(main.getByText('No episodes found.')).toBeVisible()
    await search.fill('memory')
    await main.getByRole('button', { name: /How memory/ }).press('Space')
    await search.fill('')
    const cities = main.getByRole('button', { name: /The hidden patterns/ })
    await cities.click()
    await main.getByRole('button', { name: /Move How.*down/ }).click()
    await expect(main.getByRole('listitem').first()).toContainText('hidden patterns')
    await main.getByRole('button', { name: /Move How.*up/ }).click()
    await main.getByRole('button', { name: /Remove The hidden/ }).click()
    await expect(cities).toHaveAttribute('aria-pressed', 'false')
    const link = main.getByLabel('Add by URL')
    await link.fill('invalid')
    await link.press('Enter')
    await expect(page.getByText('Unsupported link')).toBeVisible()
    await link.fill('https://youtu.be/abcdefghijk')
    await link.press('Enter')
    await expect(page.getByText('This episode is already in the Arc.')).toBeVisible()
    await link.fill('https://youtu.be/lmnopqrstuv')
    await link.press('Enter')
    await expect(page.getByText('Could not add link')).toBeVisible()
    await main.getByRole('button', { name: /Add YouTube/ }).click()
    await expect(main.getByText('Ocean research')).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 0))
    await viewportShot(page, info, 'library-editor')
    if (info.project.name === 'mobile') {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await viewportShot(page, info, 'library-editor-selection')
    }
    await submit.click()
    await expect(page).toHaveURL(/\/arc\/memory$/)
    expect(submitted).toEqual({
      name: 'Recall',
      description: 'Sounds and stories',
      is_public: true,
      sources: [
        { source_type: 'yt', source_id: 'abcdefghijk' },
        { source_type: 'yt', source_id: 'lmnopqrstuv' },
      ],
    })
  })

  test('Arc visibility rolls back on error and edit saves title, selection and visibility', async ({
    page,
  }) => {
    let isPublic = true
    let failures = 1
    let name = memory
    await page.route('**/playlists/memory**', async (route) => {
      const req = route.request()
      if (req.method() === 'GET') {
        const response = await route.fetch()
        return route.fulfill({ json: { ...(await response.json()), name, is_public: isPublic } })
      }
      if (req.url().includes('visibility')) {
        if (failures-- > 0) return route.fulfill({ status: 503, json: { detail: 'Try later' } })
        isPublic = req.url().includes('visibility=true')
      } else {
        const body = req.postDataJSON()
        expect(body.sources).toHaveLength(1)
        name = body.name
      }
      return route.fulfill({ json: { uid: 'memory' } })
    })
    await page.goto(arc)
    const main = page.getByRole('main')
    const toggle = main.getByRole('switch', { name: 'Public' })
    await toggle.click()
    await expect(page.getByText('Failed to update visibility')).toBeVisible()
    await expect(toggle).toBeChecked()
    await toggle.click()
    await expect(page.getByText('Arc is now private')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Dismiss notification' })).toHaveCount(0)
    await main.getByRole('link', { name: 'Edit' }).click()
    await expect(page).toHaveURL(/\/arc\/editArc\/memory$/)
    await expect(main.getByRole('switch')).not.toBeChecked()
    await main.getByLabel('Name', { exact: true }).fill('New title')
    await main.getByLabel(/Remove The hidden/).click()
    await main.getByRole('switch').click()
    await main.getByRole('button', { name: 'Save changes' }).click()
    await expect(main.getByRole('heading', { name: 'New title' })).toBeVisible()
    expect(isPublic).toEqual(true)
  })

  test('edit and archive errors are retryable and navigation can discard the draft', async ({
    page,
  }) => {
    let editReads = 0
    let searches = 0
    await page.route('**/playlists/memory**', (route) => {
      if (editReads++) return route.fallback()
      return route.fulfill({ status: 503, json: { detail: 'Arc unavailable' } })
    })
    await page.route('**/sources/?**', (route) => {
      if (!route.request().url().includes('q=Ocean') || searches++) return route.fallback()
      return route.fulfill({ status: 503, json: { detail: 'Search unavailable' } })
    })
    const main = page.getByRole('main')
    await page.goto(edit)
    await expect(main.getByText('Arc unavailable')).toBeVisible()
    await main.getByRole('button', { name: 'Try again' }).click()
    await expect(main.getByLabel('Name', { exact: true })).toHaveValue(memory)
    await main.getByLabel('Search archive').fill('Ocean')
    await expect(main.getByText('Search unavailable')).toBeVisible()
    await main.getByRole('button', { name: 'Try again' }).click()
    await expect(main.getByRole('button', { name: /deep ocean/i })).toBeVisible()
    await main.getByLabel('Name', { exact: true }).fill('Unsaved changes')
    await main.getByRole('link', { name: 'Cancel' }).click()
    await expect(page).toHaveURL(/\/arc\/memory$/)
    await expect(main.getByRole('heading', { name: memory })).toBeVisible()
    await page.goto('/arc/createArc')
    await main.getByRole('link', { name: 'Back to Arcs' }).click()
    await expect(page).toHaveURL(/\/explore\?tab=arcs$/)
  })

  test('non-owner cannot edit, owner can cancel, retry and confirm delete', async ({ page }, info) => {
    let deleted = 0
    await page.route('**/playlists/memory**', (route) => {
      if (route.request().method() !== 'DELETE') return route.fallback()
      if (!deleted++) return route.fulfill({ status: 503, json: { detail: 'Try later' } })
      return route.fulfill({ status: 204 })
    })
    await page.route('**/playlists/other**', (route) =>
      route.fulfill({ json: { uid: 'other', user_id: 'other-user', tracks: [] } }),
    )
    const main = page.getByRole('main')
    await page.goto('/arc/editArc/other')
    await expect(main.getByText('Only the owner can edit this Arc')).toBeVisible()
    await page.goto(edit)
    const button = main.getByRole('button', { name: 'Delete Arc' })
    await button.click()
    const modal = page.getByRole('dialog')
    await modal.getByRole('button', { name: 'Cancel' }).click()
    await expect(modal).not.toBeVisible()
    expect(deleted).toBe(0)
    await button.click()
    await expect(modal).toBeVisible()
    await viewportShot(page, info, 'library-delete')
    const confirm = modal.getByRole('button', { name: 'Delete Arc' })
    await confirm.click()
    await expect(page.getByText('Failed to delete Arc')).toBeVisible()
    await confirm.click()
    await expect(page).toHaveURL(/\/myhub\?tab=arcs$/)
    expect(deleted).toBe(2)
  })

  test('history filters, expands, copies and exports a result, then opens Studio', async ({
    page,
    context,
  }, info) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/history')
    const main = page.getByRole('main')
    await expect(main.getByText(source)).toBeVisible()
    await main.getByRole('searchbox').fill('missing')
    await expect(main.getByText('No history entries match your filter.')).toBeVisible()
    await main.getByRole('searchbox').fill('train')
    const tool = main.getByRole('combobox')
    await tool.click()
    await page.getByRole('option', { name: 'Custom Prompt' }).click()
    await expect(main.getByText('No history entries match your filter.')).toBeVisible()
    await tool.click()
    await page.getByRole('option', { name: 'Blog Post' }).click()
    await main.getByRole('button', { name: 'Expand full output' }).click()
    await expect(main.getByRole('heading', { name: 'Memory and sound' })).toBeVisible()
    await shot(page, info, 'library-history')
    await main.getByRole('button', { name: 'Copy' }).click()
    await expect(page.getByText('Copied to clipboard')).toBeVisible()
    const clipboard = await page.evaluate(() => navigator.clipboard.readText())
    expect(clipboard).toContain('## Memory and sound')
    const download = page.waitForEvent('download')
    await main.getByRole('button', { name: 'Download Markdown' }).click()
    const file = await download
    expect(file.suggestedFilename()).toMatch(/\.md$/)
    expect(await readFile(await file.path(), 'utf8')).toEqual(clipboard)
    await main.getByRole('button', { name: 'Collapse' }).click()
    await main.getByRole('link', { name: 'Open in Studio' }).click()
    await expect(page).toHaveURL(/\/yt\/abcdefghijk\?tab=playground$/)
  })

  test('history handles failed, empty and paginated results and finds the end of custom prompts', async ({
    page,
  }) => {
    let count = 0
    await page.route('**/sandbox/?**', (route) => {
      count += 1
      if (count === 1) return route.fulfill({ status: 503, json: { detail: 'Offline' } })
      if (count === 2) return route.fulfill({ json: [] })
      const offset = Number(new URL(route.request().url()).searchParams.get('offset'))
      return route.fulfill({
        json: Array.from({ length: offset ? 1 : 20 }, (_, i) => ({
          source_type: 'yt',
          source_id: 'abcdefghijk',
          title: 'Idea ' + (offset + i),
          creator_name: 'James',
          request: {
            command: {
              prompt:
                'A sufficiently long custom instruction to exceed the limited number of characters in the preview for item ' +
                (offset + i),
            },
          },
          response: 'A result',
        })),
      })
    })
    await page.goto('/history')
    const main = page.getByRole('main')
    await main.getByRole('button', { name: 'Try again' }).click()
    await expect(main.getByText('No Studio runs yet')).toBeVisible()
    await page.reload()
    await expect(main.getByRole('article')).toHaveCount(20)
    await main.getByRole('searchbox').fill('item 20')
    await main.getByRole('button', { name: 'Load more' }).click()
    await expect(main.getByText('Idea 20')).toBeVisible()
    await expect(main.getByText('James')).toBeVisible()
  })
})
