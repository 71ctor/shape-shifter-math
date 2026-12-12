// Every colour pair the site draws, in both themes, against WCAG 2.1 AA: text 4.5:1, lines, markers and
// the focus ring 3:1. The colours are read from src/style.css, so a change there is checked at once.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { contrastRatio, luminance, parseHex } from '../src/contrast.ts'

function theme(selector: string): Record<string, string> {
  const css = readFileSync('src/style.css', 'utf8')
  const start = css.indexOf(`${selector} {`)
  const body = css.slice(start, css.indexOf('\n}', start))
  const vars: Record<string, string> = {}
  for (const m of body.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)) vars[m[1]] = m[2]
  return vars
}
const light = theme(':root')
const THEMES = { light, dark: { ...light, ...theme(":root[data-theme='dark']") } }

// [foreground, background, minimum ratio, what it is]
const PAIRS: Array<[string, string, number, string]> = [
  // Text
  ['ink', 'paper', 4.5, 'body text on the page'],
  ['ink', 'card', 4.5, 'body text on a panel'],
  ['muted', 'paper', 4.5, 'secondary text on the page'],
  ['muted', 'card', 4.5, 'secondary text on a panel'],
  ['on-primary', 'primary', 4.5, 'button text'],
  ['badge-text', 'badge-bg', 4.5, 'level badge'],
  ['on-done', 'done-bg', 4.5, 'done badge'],
  ['right', 'card', 4.5, 'right answer text'],
  ['wrong', 'card', 4.5, 'wrong answer text'],
  ['canvas-label', 'canvas-bg', 4.5, 'axis numbers on the graph'],
  // Lines, markers, controls
  ['focus', 'paper', 3, 'focus ring on the page'],
  ['focus', 'card', 3, 'focus ring on a panel'],
  ['focus', 'canvas-bg', 3, 'focus ring on a graph'],
  ['line', 'card', 3, 'control border'],
  ['outline', 'paper', 3, 'panel outline'],
  ['primary', 'card', 3, 'button fill against its panel'],
  ['done-border', 'card', 3, 'done badge border'],
  ['canvas-axis', 'canvas-bg', 3, 'graph axes'],
  ['curve-mine', 'canvas-bg', 3, 'your curve'],
  ['curve-start', 'canvas-bg', 3, 'the first curve and the derivative'],
  ['curve-target', 'canvas-bg', 3, 'the tangent and the target curve'],
]

describe('relative luminance', () => {
  it('white is 1 and black is 0', () => {
    expect(luminance(parseHex('#ffffff')!)).toBeCloseTo(1, 12)
    expect(luminance(parseHex('#000000')!)).toBe(0)
  })
  it('known contrast values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 10)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })
})

describe('theme colour pairs', () => {
  for (const [themeName, colours] of Object.entries(THEMES)) {
    for (const [fg, bg, min, what] of PAIRS) {
      it(`${themeName}: ${what} (${fg} on ${bg}) is at least ${min}:1`, () => {
        const a = colours[fg]
        const b = colours[bg]
        expect(a, `--${fg} is missing`).toBeDefined()
        expect(b, `--${bg} is missing`).toBeDefined()
        const ratio = contrastRatio(a, b)
        expect(ratio, `${a} on ${b} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(min)
      })
    }
  }
})
