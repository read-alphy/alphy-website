import { expect, shot, test } from './fixtures'

test('white-label embed brief renders cleanly without app shell chrome', async ({ page }, info) => {
  await page.goto('/embed/arc/memory?mode=brief')
  await expect(page.getByText('Client Weekly Radar Brief')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Memory and perception' })).toBeVisible()
  await expect(page.getByText(/vector memory/i)).toBeVisible()
  // No primary sidebar navigation chrome on white-label embed routes
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0)
  await shot(page, info, 'embed-brief')
})

test('plans page discloses Agency $199/mo and Analyst / Fund Radar $249/mo tiers upfront', async ({
  page,
}) => {
  await page.goto('/plans')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: 'Agency Tier', exact: true })).toBeVisible()
  await expect(main.getByText('$199', { exact: true })).toBeVisible()
  await expect(main.getByRole('heading', { name: 'Analyst / Fund Radar', exact: true })).toBeVisible()
  await expect(main.getByText('$249', { exact: true })).toBeVisible()
})
