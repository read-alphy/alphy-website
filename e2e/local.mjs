// Optional, read-only check of the local development stack. Never run against a remote host.
import { chromium, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const app = 'http://localhost:3000'
const api = 'http://127.0.0.1:8000'
const allowed = new Set([app, api, 'http://localhost:8000'])
const dir = 'qa-output/local'
await mkdir(dir, { recursive: true })
const records = await fetch(api + '/sources/?limit=6').then((r) => r.json())
const collections = await fetch(api + '/playlists/?limit=3').then((r) => r.json())
if (!Array.isArray(records) || !Array.isArray(collections)) throw Error('Local API unavailable')
console.log('Public results:', records.length, 'recordings,', collections.length, 'Arcs')
const browser = await chromium.launch()
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', (route) => {
      const request = route.request()
      if (
        allowed.has(new URL(request.url()).origin) &&
        ['GET', 'HEAD', 'OPTIONS'].includes(request.method())
      )
        return route.continue()
      return route.abort()
    })
    await page.goto(app, { timeout: 60000 })
    const main = page.getByRole('main')
    await expect(main.locator('article')).toHaveCount(records.length)
    await expect(main.getByRole('heading', { level: 1 })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await main.locator('img').evaluateAll((imgs) => imgs.forEach((img) => (img.loading = 'eager')))
    await expect
      .poll(
        () =>
          main
            .locator('img')
            .evaluateAll((imgs) => imgs.every((img) => img.complete && img.naturalWidth > 0)),
        { timeout: 15000 },
      )
      .toBe(true)
    await page.screenshot({ path: dir + '/home-' + width + '.png', fullPage: true })
    await page.goto(app + '/explore', { timeout: 60000 })
    if (records.length) {
      const link = main.locator('article a').first()
      await expect(link).toBeVisible({ timeout: 30000 })
      const path = await link.getAttribute('href')
      await page.goto(new URL(path, app).href, { timeout: 60000 })
      await expect(page.getByRole('region', { name: 'Reader' })).toBeVisible({ timeout: 15000 })
      await page.screenshot({ path: dir + '/reader-' + width + '.png' })
    }
    if (collections.length) {
      await page.goto(app + '/arc/' + encodeURIComponent(collections[0].uid), { timeout: 60000 })
      await expect(main.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15000 })
    }
    expect(errors).toEqual([])
    console.log('Local stack passed at', width)
    await page.close()
  }
} finally {
  await browser.close()
}
