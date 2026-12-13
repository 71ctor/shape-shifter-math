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

test.describe('Graph pointer: pan, hover, keep, drag the point', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse only')
  const open = async (page: Page) => {
    await page.goto('/#explorer')
    await type(page, 'x^2')
    await expect(page.locator('#explorer-d-plain')).toHaveText(/2\s*\*?\s*x/)
    await page.locator('#explorer-x').fill('1')
    await page.locator('#explorer-x').blur()
  }
  // The screen position of a point on the top graph, read from the page's own view.
  const screenOf = async (page: Page, x: number, y: number) => {
    const box = (await page.locator('#explorer-top').boundingBox())!
    // The default view is centred on 0 and shows 10 units each way across the width.
    return { x: box.x + box.width / 2 + (x / 10) * (box.width / 2), y: box.y + box.height / 2 - (y / 10) * (box.width / 2) }
  }

  test('hovering the curve shows its coordinates, and the label follows the curve', async ({ page }) => {
    await open(page)
    const p = await screenOf(page, 2.5, 6.25)
    await page.mouse.move(p.x, p.y + 3)
    const tip = page.locator('#explorer-top ~ .graph-inspect .gi-hover.gi-tip')
    await expect(tip).toBeVisible()
    const text = (await tip.textContent())!.replace('−', '-')
    const m = text.match(/\(([-\d.]+), ([-\d.]+)\)/)!
    expect(Number(m[2])).toBeCloseTo(Number(m[1]) ** 2, 1) // y is on the curve
    await page.mouse.move(p.x, p.y - 120)
    await expect(tip).toBeHidden()
  })

  test('a click keeps the point, a second click or Escape removes it', async ({ page }) => {
    await open(page)
    const p = await screenOf(page, -2.5, 6.25)
    await page.mouse.click(p.x, p.y)
    const kept = page.locator('#explorer-top ~ .graph-inspect .gi-stuck.gi-tip')
    await expect(kept).toHaveCount(1)
    await page.mouse.move(p.x + 100, p.y + 200)
    await expect(kept).toBeVisible()
    await page.mouse.click(p.x, p.y)
    await expect(kept).toHaveCount(0)
    await page.mouse.click(p.x, p.y)
    await expect(kept).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(kept).toHaveCount(0)
  })

  test('dragging empty space with the left button pans, and the point stays where it was', async ({ page }) => {
    await open(page)
    const before = await page.locator('#explorer-slope').textContent()
    const a = await screenOf(page, -6, -6)
    const range = page.locator('#explorer-view .view-range')
    const was = await range.textContent()
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
    await page.mouse.move(a.x + 80, a.y + 40, { steps: 6 })
    await page.mouse.up()
    expect(await range.textContent()).not.toBe(was)
    expect(await page.locator('#explorer-slope').textContent()).toBe(before)
  })

  test('dragging the point itself moves it along the curve', async ({ page }) => {
    await open(page)
    const from = await screenOf(page, 1, 1)
    const to = await screenOf(page, 2, 4)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 6 })
    await page.mouse.up()
    await expect(page.locator('#explorer-slope')).toContainText('4')
  })

  test('a double click moves the point to that x', async ({ page }) => {
    await open(page)
    const p = await screenOf(page, -2, 0)
    await page.mouse.dblclick(p.x, p.y)
    await expect(page.locator('#explorer-slope')).toContainText(/[-−]4/)
  })
})

test('on a phone a tap on the curve keeps its coordinates', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only')
  await page.goto('/#explorer')
  await type(page, 'x^2')
  await expect(page.locator('#explorer-d-plain')).toHaveText(/2\s*\*?\s*x/)
  const box = (await page.locator('#explorer-top').boundingBox())!
  await page.locator('#explorer-top').scrollIntoViewIfNeeded()
  const b2 = (await page.locator('#explorer-top').boundingBox())!
  void box
  await page.touchscreen.tap(b2.x + b2.width / 2 + (-2.5 / 10) * (b2.width / 2), b2.y + b2.height / 2 - (6.25 / 10) * (b2.width / 2))
  await expect(page.locator('#explorer-top ~ .graph-inspect .gi-stuck.gi-tip')).toHaveCount(1)
})

test.describe('Graph Lab: keep points and fit the view', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse only')
  const openLab = async (page: Page, formula: string) => {
    await page.goto('/#lab')
    await page.locator('#lab-clear').click() // start from one empty formula
    const box = page.locator('.lab-input').first()
    await box.fill(formula)
    await expect(page.locator('#lab-summary')).toContainText('Plotted')
    return box
  }

  test('a click on the curve keeps its point, and Escape removes it', async ({ page }) => {
    await openLab(page, 'x^2 - 4')
    const c = (await page.locator('#lab-graph').boundingBox())!
    // The default view shows 10 units each way across the width.
    const at = (x: number, y: number) => ({ x: c.x + c.width / 2 + (x / 10) * (c.width / 2), y: c.y + c.height / 2 - (y / 10) * (c.width / 2) })
    const p = at(3, 5)
    await page.mouse.click(p.x, p.y)
    const kept = page.locator('#lab-graph ~ .graph-inspect .gi-stuck.gi-tip')
    await expect(kept).toHaveCount(1)
    await expect(kept).toContainText('5')
    await page.keyboard.press('Escape')
    await expect(kept).toHaveCount(0)
  })

  test('Fit view zooms in on a small curve and out on a wide one', async ({ page }) => {
    await openLab(page, '0.1*(x^2 - 1)')
    const range = page.locator('#lab-view .view-range')
    await page.locator('#lab-fit').click()
    const small = (await range.textContent())!
    expect(small).toMatch(/from/)
    const width = (t: string) => { const m = t.replace(/−/g, '-').match(/x from (-?[\d.]+) to (-?[\d.]+)/)!; return Number(m[2]) - Number(m[1]) }
    await page.locator('.lab-input').first().fill('(x - 20)*(x + 20)')
    await expect(page.locator('#lab-summary')).toContainText('Plotted')
    await page.locator('#lab-fit').click()
    const big = (await range.textContent())!
    expect(width(big)).toBeGreaterThan(width(small) * 3)
  })
})

test('a Graph Lab link opens the same formulas on a fresh page', async ({ page, context, isMobile }) => {
  test.skip(isMobile, 'clipboard permission is for the laptop run')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/#lab')
  await page.locator('#lab-clear').click()
  await page.locator('.lab-input').first().fill('y = x^3 - 3x')
  await expect(page.locator('#lab-summary')).toContainText('Plotted')
  await page.locator('#lab-share').click()
  await expect(page.locator('#lab-summary')).toContainText('Link copied')
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toContain('#lab?f=')
  const fresh = await context.newPage()
  await fresh.goto(link)
  await expect(fresh.locator('.lab-input').first()).toHaveValue('y = x³ - 3x')
  expect(new URL(fresh.url()).hash).toBe('#lab')
})

test('Graph Lab shows powers as superscripts and the keypad has tabs', async ({ page, isMobile }) => {
  await page.goto('/#lab')
  await page.locator('#lab-clear').click()
  const input = page.locator('.lab-input').first()
  await input.pressSequentially('x^2')
  await expect(input).toHaveValue('x²')
  await expect(page.locator('#lab-summary')).toContainText('Plotted: x²')
  await page.locator('#lab-keypad-toggle').click()
  const pad = page.locator('#lab-keypad')
  await expect(pad).toBeVisible()
  await input.fill('')
  await pad.getByRole('button', { name: 'x squared' }).click()
  await expect(input).toHaveValue('²')
  await pad.getByRole('button', { name: 'fraction' }).click()
  await expect(input).toHaveValue('²()/()')
  await pad.getByRole('tab', { name: 'Functions' }).click()
  await expect(pad.getByRole('button', { name: 'inverse sine' })).toBeVisible()
  await pad.getByRole('tab', { name: 'Letters' }).click()
  await expect(pad.getByRole('button', { name: 'b', exact: true })).toBeVisible()
  const box = await pad.boundingBox()
  expect(box!.width).toBeGreaterThan(isMobile ? 300 : 500) // a wide panel, not a tall grid
  if (!isMobile) {
    const graph = await page.locator('#lab-graph').boundingBox()
    expect(box!.y).toBeGreaterThan(graph!.y + graph!.height - 2) // docked under the graph
  }
})
