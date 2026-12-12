import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { contrastRatio, parseHex } from '../src/contrast.ts'

describe('contrastRatio', () => {
  it('black on white is 21 and a colour on itself is 1', () => {
    expect(contrastRatio('#000', '#fff')).toBeCloseTo(21, 6)
    expect(contrastRatio('#123456', '#123456')).toBeCloseTo(1, 12)
  })
  it('matches known WCAG values', () => {
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2)
  })
  it('is the same either way round, and reads short hex', () => {
    expect(contrastRatio('#fff', '#2563eb')).toBe(contrastRatio('#2563eb', '#ffffff'))
    expect(parseHex('#abc')).toEqual([170, 187, 204])
    expect(parseHex('red')).toBeNull()
  })
})

// The theme colours are CSS custom properties in src/style.css: light in :root, dark in :root[data-theme='dark'].
function theme(selector: string): Record<string, string> {
  const css = readFileSync('src/style.css', 'utf8')
  const start = css.indexOf(`${selector} {`)
  const body = css.slice(start, css.indexOf('\n}', start))
  const vars: Record<string, string> = {}
  for (const m of body.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{3,6})\b/g)) vars[m[1]] = m[2]
  return vars
}
const light = theme(':root')
const dark = { ...light, ...theme(":root[data-theme='dark']") }

describe('focus ring colour', () => {
  for (const [name, t] of [['light', light], ['dark', dark]] as const) {
    for (const bg of ['paper', 'card', 'canvas-bg']) {
      it(`${name} theme: focus on ${bg} is at least 3:1`, () => {
        expect(t.focus, 'focus colour').toBeDefined()
        expect(t[bg], bg).toBeDefined()
        expect(contrastRatio(t.focus, t[bg])).toBeGreaterThanOrEqual(3)
      })
    }
  }
})

describe('keyboard order', () => {
  it('no file in src/explorer uses a positive tabindex', () => {
    for (const file of readdirSync('src/explorer')) {
      const text = readFileSync(`src/explorer/${file}`, 'utf8')
      expect(/tabindex\s*=\s*["']?[1-9]/i.test(text), file).toBe(false)
    }
  })
  it('every view has a skip link wired in', () => {
    for (const file of ['view.ts', 'integration.ts', 'learn.ts']) {
      expect(readFileSync(`src/explorer/${file}`, 'utf8'), file).toMatch(/skipLink\(root/)
    }
  })
})
