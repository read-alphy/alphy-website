import { readFile } from 'node:fs/promises'
import type { Locator, Page } from '@playwright/test'
import { test, expect, signIn, shot } from './fixtures'
import { STUDIO_TOOLS } from '../src/lib/studio-tools'

const reader = '/yt/abcdefghijk'
const source = { source_type: 'yt', source_id: 'abcdefghijk' }
const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true })
const summary = (page: Page) => page.getByRole('article', { name: 'Summary' })
const dock = (page: Page) => page.getByRole('complementary', { name: 'Media player' })
const transcript = (page: Page) => page.getByRole('region', { name: 'Transcript', exact: true })
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText())
const selectQuote = async (row: Locator) => {
  await row.scrollIntoViewIfNeeded()
  await row.evaluate((node) => window.getSelection()?.selectAllChildren(node))
}
const download = async (page: Page, item: Locator, suffix: string, expected: string) => {
  const downloading = page.waitForEvent('download')
  await item.click()
  const file = await downloading
  expect(file.suggestedFilename().endsWith(suffix)).toBeTruthy()
  expect(await readFile(await file.path(), 'utf8')).toContain(expected)
}

test.beforeEach(async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL })
  // Receive real postMessage commands at the embed boundary without streaming media.
  await page.route('https://www.youtube.com/embed/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<body><output></output><script>
      window.addEventListener('message', e => {
        const msg = JSON.parse(e.data)
        if (msg.func === 'seekTo') document.querySelector('output').textContent = String(msg.args[0])
      })
    </script></body>`,
    }),
  )
})

test('reader layout, text size, copy, dark mode, keyboard tabs and guest controls', async ({
  page,
}, info) => {
  await page.goto(reader)
  const panel = page.getByRole('region', { name: 'Reader' })
  await expect(panel.getByRole('heading', { level: 1 })).toHaveText(
    'How memory shapes the stories we tell',
  )
  await expect(panel.getByRole('link', { name: 'Open original' })).toHaveAttribute('href', /abcdefghijk/)
  await expect(button(page, 'Bookmark source')).toHaveCount(0)
  await shot(page, info, 'reader')
  const text = summary(page).locator('li').first()
  for (const [size, pixels] of [
    ['Small', '14px'],
    ['Default', '15.5px'],
    ['Large', '17px'],
  ]) {
    const control = panel.getByRole('button', { name: size + ' text' })
    await control.click()
    await expect(control).toHaveAttribute('aria-pressed', 'true')
    await expect(text).toHaveCSS('font-size', pixels)
  }
  await button(summary(page), 'Copy').click()
  await expect.poll(() => clipboard(page)).toContain('Each time we tell')
  await button(panel, 'Summary').click()
  await expect(summary(page)).toBeInViewport()
  if (info.project.name === 'desktop') {
    await button(page, 'Collapse interactive panel').click()
    await expect(tab(page, 'Q&A')).toBeHidden()
    await button(page, 'Show tools').click()
  }
  await tab(page, 'Q&A').click()
  await page.keyboard.press('ArrowRight')
  await expect(tab(page, 'Studio')).toHaveAttribute('aria-selected', 'true')
  const studio = page.getByRole('tabpanel', { name: 'Studio' })
  await expect(studio.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', /playground/)
  await button(studio, 'History').click()
  await expect(studio.getByText('Sign in to view past creations.')).toBeVisible()
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto(reader)
  await expect(page.locator('html')).toHaveClass(/dark/)
  await shot(page, info, 'reader-dark')
})

test('timestamp zero, seek without a reload, share time, skip, minimize, close and resume', async ({
  page,
}) => {
  await page.goto(reader)
  await button(page, 'Play').click()
  const player = dock(page)
  await expect(player.locator('iframe')).toHaveAttribute('src', /start=0/)
  await button(page, 'Hide player').click()
  await expect(player).toHaveCount(0)
  await button(summary(page), 'Jump to 00:00').click()
  const frame = player.locator('iframe')
  await expect(frame.contentFrame().locator('output')).toBeAttached()
  await button(summary(page), 'Jump to 01:05').click()
  await expect(frame.contentFrame().locator('output')).toHaveText('65')
  await expect(frame).toHaveAttribute('src', /start=0/)
  await button(player, 'Forward 15 seconds').click()
  await expect(player.getByText('01:20')).toBeVisible()
  await button(player, 'Rewind 15 seconds').click()
  await expect(player.getByText('01:05')).toBeVisible()
  await button(player, 'Minimize player').click()
  await expect(frame).toBeHidden()
  await button(player, 'Expand player').click()
  await expect(frame).toBeVisible()
  for (const [label, suffix] of [
    ['Copy link at 01:05', '?t=65'],
    ['Copy link', ''],
  ]) {
    await button(page, 'Share source').click()
    await page.getByRole('menuitem', { name: label, exact: true }).click()
    await expect.poll(() => clipboard(page)).toBe(page.url() + suffix)
  }
  await button(player, 'Close player').click()
  await button(page, 'Play').click()
  await expect(frame).toHaveAttribute('src', /start=65/)
  await page.goto(reader + '?t=65')
  await expect(frame).toHaveAttribute('src', /start=65/)
  await expect(transcript(page).locator('[aria-current=time]')).toContainText('A sound')
})

test('search transcript, navigate matches, clear, seek and use every selection action', async ({
  page,
}, info) => {
  await page.goto(reader)
  await button(page, 'Transcript (3)').click()
  const search = page.getByRole('searchbox', { name: 'Search transcript' })
  await search.fill('unmatched[*]')
  await expect(button(page, 'Next match')).toBeDisabled()
  await search.press('Escape')
  await expect(search).toHaveValue('')
  await search.fill('THINK')
  await expect(transcript(page).locator('mark')).toHaveCount(2)
  await search.press('Enter')
  await expect(transcript(page).getByText('1 / 2')).toBeVisible()
  await button(page, 'Previous match').click()
  await expect(transcript(page).getByText('2 / 2')).toBeVisible()
  await button(page, 'Next match').click()
  await button(page, 'Clear search').click()
  await search.fill('memory')
  await expect(transcript(page).locator('mark')).toHaveText(['memory'])
  await shot(page, info, 'reader-search')
  await button(page, 'Clear search').click()
  await button(transcript(page), 'Jump to 01:05').click()
  await expect(dock(page).getByText('01:05')).toBeVisible()
  await button(page, 'Close player').click()
  const quote = transcript(page).locator('p').filter({ hasText: 'A sound' })
  const tools = page.getByRole('toolbar', { name: 'Selection actions' })
  await selectQuote(quote)
  await expect(tools).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tools).toBeHidden()
  await selectQuote(quote)
  await button(tools, 'Copy link').click()
  await expect.poll(() => clipboard(page)).toContain(reader + '?t=65')
  await selectQuote(quote)
  await button(tools, 'Ask AI').click()
  await expect(page.getByLabel('Ask a question about this source')).toHaveValue(/A sound/)
  if (info.project.name === 'mobile') await tab(page, 'Read').click()
  await selectQuote(quote)
  await button(tools, 'Create with quote').click()
  await expect(page.getByLabel('Custom studio prompt')).toHaveValue(/A sound/)
})

test('download all transcript and summary formats', async ({ page }) => {
  await page.goto(reader)
  for (const [name, suffix, content] of [
    ['Editorial Markdown (.md)', '.md', 'The stories we keep'],
    ['Plain Transcript (.txt)', '.txt', 'Think of your first kitchen'],
    ['Timestamped Transcript (.txt)', '-timestamped.txt', '01:05'],
    ['Subtitles (.srt)', '.srt', '00:01:05,000 -->'],
  ]) {
    await button(page, 'Download transcript or summary').click()
    await download(page, page.getByRole('menuitem', { name }), suffix, content)
  }
})

test('stream a cited answer, copy, follow citations, retry the original question, stop and clear', async ({
  page,
}, info) => {
  const questions: string[] = []
  await page.routeWebSocket('**/ws/question', (socket) =>
    socket.onMessage(async (data) => {
      const request = JSON.parse(String(data))
      expect(request.source).toEqual(source)
      questions.push(request.question)
      if (request.question === 'Stop this') return
      socket.send(JSON.stringify({ sources: [{ start: 65, text: 'A sound can bring a memory back.' }] }))
      socket.send(JSON.stringify({ a: 'Sounds help us ' }))
      socket.send(JSON.stringify({ a: 'remember places [1].' }))
      await socket.close({ code: 1000 })
    }),
  )
  await page.goto(reader + '?tab=qa')
  const qa = page.getByRole('tabpanel', { name: 'Q&A' })
  const question = qa.getByRole('textbox')
  await button(qa, 'How do we remember places?').click()
  await expect(button(qa, 'Copy')).toBeVisible()
  await shot(page, info, 'reader-answer')
  await button(qa, 'Copy').click()
  await expect.poll(() => clipboard(page)).toBe('Sounds help us remember places [1].')
  for (const citation of [
    qa.getByRole('link', { name: '[1]' }),
    qa.getByRole('button', { name: /A sound/ }),
  ]) {
    await citation.click()
    await expect(dock(page).getByText('01:05')).toBeVisible()
    await expect(transcript(page).locator('[aria-current=time]')).toBeInViewport()
    await button(page, 'Close player').click()
    await tab(page, 'Q&A').click()
  }
  await question.fill('A second question')
  await question.press('Enter')
  await expect(button(qa, 'Retry')).toHaveCount(2)
  await button(qa, 'Retry').first().click()
  await expect
    .poll(() => questions)
    .toEqual(['How do we remember places?', 'A second question', 'How do we remember places?'])
  await question.fill('Stop this')
  await button(qa, 'Send question').click()
  await button(qa, 'Stop generating').click()
  await expect(qa.getByText('Stopped.')).toBeVisible()
  await button(qa, 'Clear').click()
  await expect(button(qa, 'How do we remember places?')).toBeVisible()
})

test('authentication errors and REST fallback on failed streaming', async ({ page }) => {
  await page.routeWebSocket('**/ws/question', (socket) =>
    socket.onMessage((data) => {
      const { question } = JSON.parse(String(data))
      socket.send(
        JSON.stringify({ error: question === 'Private' ? 'Sign in to continue.' : 'Service down' }),
      )
    }),
  )
  await page.route('**/sources/yt/abcdefghijk/question', (route) =>
    route.fulfill({ json: { answer: 'Recovered answer.', sources: [] } }),
  )
  await page.goto(reader + '?tab=qa')
  const qa = page.getByRole('tabpanel', { name: 'Q&A' })
  await qa.getByRole('textbox').fill('Private')
  await button(qa, 'Send question').click()
  await expect(qa.getByRole('link', { name: 'Sign in to continue' })).toHaveAttribute('href', /tab%3Dqa/)
  await qa.getByRole('textbox').fill('Recover')
  await button(qa, 'Send question').click()
  await expect(qa.getByText('Recovered answer.')).toBeVisible()
})

test('Studio tools, settings, custom generation, stop, retry, export and history', async ({
  page,
}, info) => {
  await signIn(page)
  const commands: unknown[] = []
  await page.routeWebSocket('**/sandbox/ws', (socket) =>
    socket.onMessage(async (data) => {
      const { id_token, ...request } = JSON.parse(String(data))
      expect(id_token).toBeTruthy()
      commands.push(request)
      if (request.command === 'blog_post') return
      if (request.command === 'twitter_thread') return socket.send('ERROR: Draft unavailable.')
      socket.send('## First draft\n\n')
      socket.send('The memory of a place.')
      await socket.close({ code: 1000 })
    }),
  )
  await page.goto(reader + '?tab=playground')
  const studio = page.getByRole('tabpanel', { name: 'Studio' })
  await expect(button(studio, 'Custom Prompt')).toBeVisible()
  await shot(page, info, 'reader-studio')
  for (const category of ['Writing', 'Research', 'Finance', 'Video & Audio', 'Social', 'All']) {
    const option = button(studio, category)
    await option.click()
    await expect(option).toHaveAttribute('aria-pressed', 'true')
  }
  for (const tool of STUDIO_TOOLS) {
    await button(studio, tool.title).click()
    await expect(button(studio, 'Generate ' + tool.title)).toBeVisible()
  }
  await button(studio, 'Blog Post').click()
  await button(studio, 'Generate Blog Post').click()
  await expect.poll(() => commands.length).toBe(1)
  await button(studio, 'Stop').click()
  await button(studio, 'X Thread').click()
  await button(studio, 'Generate X Thread').click()
  await expect(studio.getByText('Draft unavailable.')).toBeVisible()
  await button(studio, 'Custom Prompt').click()
  await expect(button(studio, 'Generate Custom Prompt')).toBeDisabled()
  await studio.getByLabel('Custom studio prompt').fill('Write a story')
  await button(studio, 'Settings').click()
  for (const name of ['Teacher', 'Detailed', 'Short', 'Full Transcript']) {
    await button(studio, name).click()
    await expect(button(studio, name)).toHaveAttribute('aria-pressed', 'true')
  }
  await studio.getByRole('button', { name: /Teacher · Detailed/ }).click()
  await button(studio, 'Generate Custom Prompt').click()
  await expect(studio.getByText('The memory of a place.')).toBeVisible()
  await expect
    .poll(() => commands[2])
    .toEqual({
      ...source,
      command: { prompt: 'Write a story' },
      manner: 'teacher',
      slider_detail: 'high',
      slider_length: 'short',
      summary_lang: null,
    })
  await button(studio, 'Regenerate').click()
  await expect.poll(() => commands.length).toBe(4)
  await button(studio, 'Copy').click()
  await expect.poll(() => clipboard(page)).toContain('First draft')
  await download(page, button(studio, 'Download Markdown'), '.md', '## First draft')
  await button(studio, 'History').click()
  const entry = studio.getByRole('button', { name: /Blog Post/ })
  await entry.click()
  await expect(studio.getByText('Memory and sound')).toBeVisible()
  await button(studio, 'Copy').click()
  await expect.poll(() => clipboard(page)).toContain('Memory and sound')
  await download(page, button(studio, '.md'), '.md', 'Memory and sound')
  await entry.click()
  await button(studio, 'Create').click()
  await studio.getByRole('group', { name: 'Tool categories' }).scrollIntoViewIfNeeded()
})

test('save, remove, roll back a failed bookmark, change visibility and add to Arcs', async ({
  page,
}) => {
  await signIn(page)
  const requests: string[] = []
  await page.route('**/sources/yt/abcdefghijk/*', (route) => {
    const req = route.request()
    if (req.method() !== 'PATCH') return route.fallback()
    requests.push(new URL(req.url()).search)
    return route.fulfill({ status: requests.length === 3 ? 500 : 200, json: {} })
  })
  let added: unknown
  await page.route('**/playlists/cities', (route) => {
    if (route.request().method() === 'PATCH') {
      added = route.request().postDataJSON()
      return route.fulfill({ json: { uid: 'cities' } })
    }
    return route.fulfill({ json: { name: 'The shape of cities', uid: 'cities', tracks: [] } })
  })
  let created: unknown
  await page.route('**/playlists/', (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    created = route.request().postDataJSON()
    return route.fulfill({ json: { uid: 'new-arc' } })
  })
  await page.goto(reader)
  await button(page, 'Bookmark source').click()
  await button(page, 'Remove bookmark').click()
  await button(page, 'Bookmark source').click()
  await expect(page.getByText('Could not update bookmark')).toBeVisible()
  await expect(button(page, 'Bookmark source')).toBeEnabled()
  const visibility = page.getByRole('switch', { name: 'Public' })
  await visibility.click()
  await expect(page.getByRole('switch', { name: 'Private' })).toBeEnabled()
  expect(requests).toEqual(['?bookmark=true', '?bookmark=false', '?bookmark=true', '?visibility=false'])
  await button(page, 'Add to Arc').click()
  const pop = page.getByRole('dialog')
  await button(pop, 'Memory and perception').click()
  await expect(button(pop, 'Memory and perception')).toBeDisabled()
  await button(pop, 'The shape of cities').click()
  await expect.poll(() => added).toMatchObject({ sources: [source] })
  await pop.getByLabel('New Arc name').fill('Recall')
  await button(pop, 'Create').click()
  await expect.poll(() => created).toMatchObject({ name: 'Recall', sources: [source], is_public: false })
  await page.keyboard.press('Escape')
  await expect(pop).toBeHidden()
})

test('private upload, translation, pending status, polling and failed status', async ({ page }) => {
  await signIn(page)
  const record = {
    source_type: 'up',
    source_id: 'notes',
    lang: 'en',
    title: 'Lecture.mp3',
    is_public: false,
  }
  const english = { lang: 'en', key_takeaways: ['A place I remember.'], complete: true }
  const spanish = { lang: 'es', key_takeaways: ['Un lugar que recuerdo.'], complete: true }
  let translated = false
  let calls = 0
  await page.route('**/sources/up/notes*', (route) => {
    if (route.request().method() === 'POST') {
      translated = new URL(route.request().url()).searchParams.get('lang') === 'es'
      return route.fulfill({ json: spanish })
    }
    calls++
    if (calls === 1)
      return route.fulfill({ json: { ...record, status: 'transcribing', complete: false } })
    return route.fulfill({
      json: {
        ...record,
        status: 'ready',
        complete: true,
        summaries: translated ? [english, spanish] : [english],
      },
    })
  })
  await page.goto('/up/notes')
  await expect(page.getByRole('status').filter({ hasText: 'Transcribing audio' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Lecture', exact: true })).toBeVisible()
  await expect(page.getByText('A place I remember.')).toBeVisible()
  await page.getByLabel('Summary language').click()
  await page.getByRole('option', { name: 'Español' }).click()
  await expect(page.getByText('Un lugar que recuerdo.')).toBeVisible()
  await expect.poll(() => translated).toBe(true)
  await page.getByLabel('Summary language').click()
  await page.getByRole('option', { name: 'English' }).click()
  await expect(page.getByText('A place I remember.')).toBeVisible()
  await page.route('**/sources/up/failed', (route) =>
    route.fulfill({ json: { ...record, status: 'failed', error_message: 'Audio not readable.' } }),
  )
  await page.goto('/up/failed')
  await expect(page.getByRole('alert').filter({ hasText: 'Processing failed' })).toContainText(
    'Audio not readable.',
  )
})

test('Twitch seek uses one player and Apple Podcasts opens the right episode', async ({ page }) => {
  await page.route('https://player.twitch.tv/js/embed/v1.js', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.Twitch = { Player: class {
      static READY='ready'
      constructor(id) { this.el=document.getElementById(id); this.el.append(document.createElement('output')) }
      addEventListener(event,fn) { if(event==='ready') fn() }
      seek(seconds) { this.time=seconds; this.el.firstChild.textContent=String(seconds) }
      getCurrentTime() { return this.time }
      play() {}
    } }`,
    }),
  )
  await page.goto('/tw/2145678901?t=65')
  await expect(dock(page).locator('output')).toHaveText('65')
  await button(summary(page), 'Jump to 00:00').click()
  await expect(dock(page).locator('output')).toHaveText('0')
  await page.route('https://cdn.example.com/audio/cities.mp3', (route) =>
    route.fulfill({ contentType: 'audio/mpeg', body: Buffer.alloc(128) }),
  )
  await page.goto('/ap/123456789')
  await button(page, 'Play').click()
  await expect(dock(page).locator('audio')).toHaveAttribute(
    'src',
    'https://cdn.example.com/audio/cities.mp3',
  )
  await button(page, 'Close player').click()
  await expect(dock(page)).toHaveCount(0)
  await page.goto('/sp/1RDGllXyZABKL')
  await button(page, 'Play').click()
  await expect(dock(page).getByText('Direct audio seek unavailable for this recording.')).toBeVisible()
})

test('a service error keeps the address and supports recovery in place', async ({ page }) => {
  await page.route('**/sources/yt/unavailable', (route) =>
    route.fulfill({
      json: { ...source, title: 'Recovered lecture', summaries: [], status: 'ready', complete: true },
    }),
  )
  await page.goto('/yt/unavailable')
  await expect(page.getByRole('heading', { name: 'Service temporarily unavailable' })).toBeVisible()
  await button(page, 'Try again').click()
  await expect(page.getByRole('heading', { name: 'Recovered lecture' })).toBeVisible()
  await expect(page).toHaveURL(/\/yt\/unavailable$/)
  await expect(page.getByText('No transcript is available for this source.')).toBeVisible()
  await page.goto('/yt/never-added')
  await expect(page.getByRole('heading', { name: /not found/i })).toBeVisible()
})

test('search a 2,000-segment private transcript and jump to the last result', async ({ page }) => {
  await signIn(page)
  const timestamp = (seconds: number) => new Date(seconds * 1000).toISOString().slice(11, 19) + ',000'
  const segments = Array.from({ length: 2000 }, (_, i) =>
    [
      i + 1,
      timestamp(i * 10) + ' --> ' + timestamp(i * 10 + 2),
      'Transcript segment ' + (i + 1) + '. ' + (i === 1999 ? 'Last result.' : 'More text.'),
    ].join('\n'),
  ).join('\n\n')
  await page.route('**/sources/up/long', (route) =>
    route.fulfill({
      json: {
        source_type: 'up',
        source_id: 'long',
        lang: 'en',
        status: 'ready',
        title: 'Long lecture',
        transcript: segments,
      },
    }),
  )
  await page.goto('/up/long?tab=transcript')
  const search = page.getByRole('searchbox', { name: 'Search transcript' })
  await expect(transcript(page).locator('.transcript-segment')).toHaveCount(2000)
  await search.fill('Last result')
  await expect(transcript(page).locator('mark')).toHaveCount(1)
  await search.press('Enter')
  await expect(transcript(page).locator('mark')).toBeInViewport()
  await button(page, 'Clear search').click()
  await expect(transcript(page).locator('mark')).toHaveCount(0)
})
