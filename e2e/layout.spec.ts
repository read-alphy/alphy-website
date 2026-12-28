import type { AxeResults } from 'axe-core'
import { test, expect, signIn, shot } from './fixtures'

test('check page structure, controls and contrast', async ({ page }) => {
  test.setTimeout(90_000)
  const paths = [
    '/',
    '/explore?q=memory&tab=moments',
    '/u/login',
    '/u/resetpassword',
    '/u/register',
    '/u/welcome',
    '/about',
    '/privacypolicy',
    '/plans',
    '/account',
    '/submit',
    '/myhub',
    '/history',
    '/arc/memory',
    '/yt/abcdefghijk',
    '/arc/createArc',
    '/arc/editArc/memory',
    '/plans/checkout/success',
  ]
  for (const path of paths) {
    if (path === '/account') await signIn(page)
    await page.goto(path)
    await page.locator('h1,h2').first().waitFor()
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
    const issues = await page.evaluate(async () => {
      const { violations } = await (
        window as unknown as { axe: { run: (options: object) => Promise<AxeResults> } }
      ).axe.run({
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      return violations.map((v) => [
        v.id,
        v.nodes.map((n) => [n.target, n.html, n.failureSummary]).slice(0, 3),
      ])
    })
    expect.soft(issues, path).toEqual([])
  }
})

test('fit narrow phones, tablets, compact desktops and wide displays', async ({
  page,
  isMobile,
}, info) => {
  test.setTimeout(90_000)
  await signIn(page)
  for (const width of isMobile ? [320, 768] : [1024, 1920]) {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 1080 })
    for (const [path, name] of Object.entries({
      '/': 'home',
      '/explore': 'search',
      '/yt/abcdefghijk': 'reader',
      '/submit': 'submit',
      '/myhub': 'library',
      '/arc/createArc': 'editor',
      '/account': 'account',
      '/plans': 'plans',
      '/history': 'history',
    })) {
      await page.goto(path)
      await expect(page.locator('main h1').first()).toBeVisible()
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      const outside = await page.evaluate(() =>
        Array.from(document.querySelectorAll('main button, main a, main input, header button, main h1'))
          .filter((el) => {
            const rect = el.getBoundingClientRect()
            return (
              !el.closest('[aria-hidden=true]') &&
              rect.width > 2 &&
              (rect.x < -1 || rect.right > innerWidth + 1)
            )
          })
          .map((el) => el.outerHTML.slice(0, 140)),
      )
      expect.soft(outside, path + ' at ' + width).toEqual([])
      if (name === 'home' || (width === 1024 && name === 'reader'))
        await shot(page, info, name + '-' + width)
    }
  }
})
