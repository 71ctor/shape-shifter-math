import { test, expect, type Page } from '@playwright/test'

const type = async (page: Page, text: string) => {
  const box = page.locator('#explorer-input')
  await box.fill(text)
  await box.blur()
}

test.describe('Explorer main journey', () => {
  test('x^2 gives 2x and the slope follows the point', async ({ page }) => {
    await page.goto('/#explorer')
    await type(page, 'x^2')
    await expect(page.locator('#explorer-d-plain')).toHaveText(/2\s*\*?\s*x/)
    await page.locator('#explorer-x').fill('3')
    await page.locator('#explorer-x').blur()
    await expect(page.locator('#explorer-slope')).toContainText('6')
    await page.locator('#explorer-x').fill('-1')
    await page.locator('#explorer-x').blur()
    await expect(page.locator('#explorer-slope')).toContainText('2')
    await expect(page.locator('#explorer-slope')).toContainText(/[-−]/)
  })

  test('sin(x) gives cos(x)', async ({ page }) => {
    await page.goto('/#explorer')
    await type(page, 'sin(x)')
    await expect(page.locator('#explorer-d-plain')).toHaveText(/cos\(x\)/)
  })

  test('3x^2 - 2x + 1 gives 6x - 2', async ({ page }) => {
    await page.goto('/#explorer')
    await type(page, '3x^2 - 2x + 1')
    await expect(page.locator('#explorer-d-plain')).toHaveText(/6\s*\*?\s*x\s*-\s*2/)
  })

  test('bad text shows a message and keeps the old graph', async ({ page }) => {
    await page.goto('/#explorer')
    await type(page, 'x^2')
    await page.locator('#explorer-input').fill('sin(')
    await expect(page.locator('#explorer-input-error')).not.toBeEmpty()
    await expect(page.locator('#explorer-d-plain')).toHaveText(/2\s*\*?\s*x/)
  })

  test('a corner has no tangent line', async ({ page }) => {
    await page.goto('/#explorer')
    await type(page, 'abs(x)')
    await page.locator('#explorer-x').fill('0')
    await page.locator('#explorer-x').blur()
    await expect(page.locator('#explorer-note')).toContainText(/corner|no slope|not defined/i)
    await expect(page.locator('#explorer-tangent')).not.toContainText(/y\s*=/)
  })

  test('the page link keeps the function and the point', async ({ page }) => {
    await page.goto('/#explorer?f=x%5E3&x=2')
    await expect(page.locator('#explorer-x')).toHaveValue('2')
    await expect(page.locator('#explorer-slope')).toContainText('12')
  })
})

test.describe('Pages and layout', () => {
  test('About page opens from the footer and states the privacy rule', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'About and privacy' }).click()
    await expect(page.getByRole('heading', { name: 'About Shape Shifter' })).toBeVisible()
    await expect(page.getByText('we do not collect personal data')).toBeVisible()
  })

  test('main nav links open their pages', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main' })
    for (const name of ['Explore', 'Learn', 'Graph Lab']) {
      await nav.getByRole('link', { name }).click()
      await expect(nav.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    }
  })

  test('theme toggle switches and is remembered', async ({ page }) => {
    await page.goto('/')
    await page.locator('#theme-toggle').click()
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'))
    expect(theme).toBeTruthy()
    await page.reload()
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe(theme)
  })

  for (const hash of ['#library', '#explorer', '#learn', '#lab', '#transform', '#slope', '#integration', '#practice', '#about']) {
    test(`no sideways scroll on ${hash}`, async ({ page }) => {
      await page.goto('/' + hash)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(1)
    })
  }

  test('every lesson opens with no sideways scroll and no console errors', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('/#learn')
    const select = page.locator('#learn select').first()
    const values = await select.evaluate((s) => [...(s as HTMLSelectElement).options].map((o) => o.value))
    expect(values.length).toBeGreaterThanOrEqual(10)
    for (const v of values) {
      await select.selectOption(v)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(1)
    }
    expect(errors).toEqual([])
  })
})

test('the skip link is the first tab stop and moves focus to the page without changing it', async ({ page }) => {
  await page.goto('/#explorer')
  await page.keyboard.press('Tab')
  const skip = page.locator('#skip-link')
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()
  expect(new URL(page.url()).hash).toMatch(/^#explorer/)
})
