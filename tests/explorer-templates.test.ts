import { describe, it, expect } from 'vitest'
import { TEMPLATES, getTemplate, buildExpression, defaultParams, num } from '../src/explorer/templates.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { derivative } from '../src/engine/derivative.ts'
import { createExplorerState } from '../src/explorer/state.ts'
import { compile } from '../src/lab/evaluate.ts'

const quad = getTemplate('quadratic')!
const sine = getTemplate('sine')!
const gauss = getTemplate('gaussian')!
const build = (t: typeof quad, p: Record<string, number>) => buildExpression(t, p)

describe('quadratic: tidy text', () => {
  it('a = 3, b = -2, c = 1 gives 3x^2 - 2x + 1 and f\' = 6x - 2', () => {
    const text = build(quad, { a: 3, b: -2, c: 1 })
    expect(text).toBe('3x^2 - 2x + 1')
    const store = createExplorerState(text)
    expect(store.getState().derivativeText).toBe('6x - 2')
  })
  it('a = 0, b = 2, c = 5 gives 2x + 5 and f\' = 2', () => {
    const text = build(quad, { a: 0, b: 2, c: 5 })
    expect(text).toBe('2x + 5')
    expect(createExplorerState(text).getState().derivativeText).toBe('2')
  })
  it('drops zero terms, shows b = 1 as x, and a = 1 as x^2', () => {
    expect(build(quad, { a: 0, b: 1, c: 0 })).toBe('x')
    expect(build(quad, { a: 1, b: 0, c: 0 })).toBe('x^2')
    expect(build(quad, { a: 0, b: 0, c: 0 })).toBe('0')
    expect(build(quad, { a: 0, b: 0, c: 4 })).toBe('4')
  })
  it('negative values show a minus sign, never "+ -"', () => {
    expect(build(quad, { a: -1, b: -1, c: -2 })).toBe('-x^2 - x - 2')
    expect(build(quad, { a: 2, b: -1, c: 0 })).toBe('2x^2 - x')
    for (const a of [-10, -2.5, 0, 1, 7]) for (const b of [-3, 0, 1, 2]) for (const c of [-4, 0, 5]) {
      expect(build(quad, { a, b, c })).not.toMatch(/\+ -|- -|\+ \+/)
    }
  })
  it('decimals are tidy', () => {
    expect(build(quad, { a: 0.1 + 0.2, b: 0, c: 0 })).toBe('0.3x^2')
    expect(num(-0)).toBe('0')
  })
})

describe('other templates', () => {
  it('a sin(b x)', () => {
    expect(build(sine, { a: 2, b: 3 })).toBe('2sin(3x)')
    expect(build(sine, { a: 1, b: 1 })).toBe('sin(x)')
    expect(build(sine, { a: -1, b: 2 })).toBe('-sin(2x)')
    expect(build(sine, { a: 1, b: -1 })).toBe('sin(-x)')
    expect(build(sine, { a: 0, b: 2 })).toBe('0')
  })
  it('a exp(-b x^2)', () => {
    expect(build(gauss, { a: 1, b: 1 })).toBe('exp(-x^2)')
    expect(build(gauss, { a: 2, b: 3 })).toBe('2exp(-3x^2)')
    expect(build(gauss, { a: 2, b: 0 })).toBe('2')
    expect(build(gauss, { a: 1, b: -2 })).toBe('exp(2x^2)')
  })
})

describe('text, curve and derivative always use the same values', () => {
  const direct: Record<string, (p: Record<string, number>, x: number) => number> = {
    quadratic: (p, x) => p.a * x * x + p.b * x + p.c,
    sine: (p, x) => p.a * Math.sin(p.b * x),
    gaussian: (p, x) => p.a * Math.exp(-p.b * x * x),
  }
  const directD: Record<string, (p: Record<string, number>, x: number) => number> = {
    quadratic: (p, x) => 2 * p.a * x + p.b,
    sine: (p, x) => p.a * p.b * Math.cos(p.b * x),
    gaussian: (p, x) => -2 * p.a * p.b * x * Math.exp(-p.b * x * x),
  }
  const values = [-7.5, -2, -0.5, 0, 0.3, 1, 3.7]
  for (const t of TEMPLATES.filter((x) => !x.base)) {
    it(t.id, () => {
      for (const a of values) {
        for (const b of values) {
          const p: Record<string, number> = { a, b, c: a - b }
          const text = buildExpression(t, p)
          const f = parseFunction(text)
          expect(f.ok, text).toBe(true)
          if (!f.ok) continue
          const d = derivative(f.tree)
          expect(d.ok, text).toBe(true)
          if (!d.ok) continue
          const dc = compile(d.tree)
          for (const x of [-2.2, -0.7, 0.4, 1.9]) {
            const want = direct[t.id](p, x)
            expect(f.fn(x)).toBeCloseTo(want, 3)
            expect(dc({ x })).toBeCloseTo(directD[t.id](p, x), 3)
          }
        }
      }
    })
  }
})

describe('template data', () => {
  it('has slider ranges from -10 to 10, step 0.1, and defaults inside', () => {
    for (const t of TEMPLATES) {
      for (const p of t.params) {
        expect(p.min).toBe(-10)
        expect(p.max).toBe(10)
        expect(p.step).toBe(0.1)
        expect(p.default).toBeGreaterThanOrEqual(p.min)
        expect(p.default).toBeLessThanOrEqual(p.max)
      }
      expect(parseFunction(buildExpression(t, defaultParams(t))).ok).toBe(true)
    }
  })
})
