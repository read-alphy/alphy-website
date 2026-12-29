import { expect, shot, test } from './fixtures'

test('goal-first free mini research opens 60s dossier with math checks, ±60s context, and exports', async ({
  page,
}, info) => {
  await page.goto('/')
  const goalInput = page.getByLabel('What are you trying to figure out or build?')
  await expect(goalInput).toBeVisible()
  await expect(page.getByText(/No login or card/i)).toBeVisible()

  await goalInput.fill('AI pricing and inference margins')
  await page.getByRole('button', { name: 'Run free mini research' }).click()
  await expect(page).toHaveURL(/\/research\/sample-ai-pricing-margins$/)

  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: /Do This Tomorrow/ })).toBeVisible()
  await expect(main.getByText(/Spoken math check: 64 -> 41 is -35\.9%/)).toBeVisible()
  await expect(main.getByRole('heading', { name: 'Where Experts Disagree' })).toBeVisible()
  await expect(main.getByText(/Operating variable:/)).toBeVisible()
  await expect(main.getByRole('link', { name: 'Candid Numbers CSV' })).toBeVisible()
  await expect(main.getByRole('link', { name: 'Markdown' })).toBeVisible()
  await expect(main.getByRole('link', { name: 'Ask follow-up in Collection' })).toBeVisible()

  // Open ±60s raw transcript context popover on the first citation badge
  await main.getByRole('button', { name: /Maya Patel.*01:15/ }).first().click()
  await expect(page.getByText('Raw ±60s transcript window')).toBeVisible()
  await page.keyboard.press('Escape')

  // Expand Sources checked audit log
  await main.getByRole('button', { name: /Sources checked & drop reasons/ }).click()
  await expect(main.getByText('Outside requested date window')).toBeVisible()

  await shot(page, info, 'research-dossier')
})

test('submit guest page discloses privacy/non-training policy and links sample dossier', async ({
  page,
}) => {
  await page.goto('/submit')
  await expect(page).toHaveTitle('Submit Media | Alphy')
  await expect(page.getByText(/Uploads default to private/i)).toBeVisible()
  await expect(page.getByRole('link', { name: 'View sample research dossier' })).toHaveAttribute(
    'href',
    '/research/sample-ai-pricing-margins',
  )
})
