import { describe, it, expect } from 'vitest'
import { taylor, taylorError, polynomialText, fraction, MAX_DEGREE } from '../../src/engine/taylor.ts'
import { parseFunction } from '../../src/engine/expression.ts'

const p = (t: string) => { const r = parseFunction(t); if (!r.ok) throw new Error(t); return r }
const of = (t: string, a: number, n: number) => taylor(p(t).tree, a, n)

function good(t: string, a: number, n: number) {
  const r = of(t, a, n)
  if (!r.ok) throw new Error(r.message)
  return r
}

describe('known series', () => {
  it('exp(x) at 0, degree 3: 1 + x + x²/2 + x³/6', () => {
    const r = good('exp(x)', 0, 3)
    expect(r.text).toBe('1 + x + x²/2 + x³/6')
    ;[1, 1, 1 / 2, 1 / 6].forEach((c, k) => expect(r.coefficients[k]).toBeCloseTo(c, 9))
  })
  it('sin(x) at 0, degree 5: x − x³/6 + x⁵/120', () => {
    const r = good('sin(x)', 0, 5)
    expect(r.text).toBe('x − x³/6 + x⁵/120')
    ;[0, 1, 0, -1 / 6, 0, 1 / 120].forEach((c, k) => expect(r.coefficients[k]).toBeCloseTo(c, 9))
  })
  it('cos(x), ln at 1 and 1/(1-x) match their series to 1e-9', () => {
    good('cos(x)', 0, 6).coefficients.forEach((c, k) => expect(c).toBeCloseTo([1, 0, -1 / 2, 0, 1 / 24, 0, -1 / 720][k], 9))
    good('ln(x)', 1, 4).coefficients.forEach((c, k) => expect(c).toBeCloseTo([0, 1, -1 / 2, 1 / 3, -1 / 4][k], 9))
    good('1/(1-x)', 0, 5).coefficients.forEach((c) => expect(c).toBeCloseTo(1, 9))
  })
  it('a polynomial equals itself once the degree is high enough', () => {
    const r = good('x^3 - 2x + 1', 2, 3)
    for (const x of [-3, 0, 1.5, 7]) expect(r.fn(x)).toBeCloseTo(x ** 3 - 2 * x + 1, 9)
    expect(r.text).toContain('(x − 2)')
  })
  it('the error at a is 0 for every degree', () => {
    for (let n = 0; n <= MAX_DEGREE; n++) {
      for (const [t, a] of [['exp(x)', 0], ['sin(x)', 1.3], ['exp(-x^2)', -0.5]] as const) {
        expect(taylorError(p(t).fn, good(t, a, n).fn, a), `${t} ${n}`).toBeCloseTo(0, 12)
      }
    }
  })
  it('the error grows away from a and shrinks with more degree', () => {
    const f = p('exp(x)').fn
    const low = good('exp(x)', 0, 2).fn
    const high = good('exp(x)', 0, 6).fn
    expect(taylorError(f, low, 2)).toBeGreaterThan(taylorError(f, low, 0.5))
    expect(taylorError(f, high, 1)).toBeLessThan(taylorError(f, low, 1))
  })
})

describe('refusals', () => {
  it('sqrt(x) at 0 is refused because the derivative is undefined', () => {
    const r = of('sqrt(x)', 0, 3)
    expect(r.ok).toBe(false)
    expect(r.ok === false && r.message).toMatch(/first derivative is not defined/)
    expect(of('sqrt(x)', 0, 0).ok).toBe(true) // degree 0 needs no derivative
  })
  it('abs(x) at 0, ln(x) at 0 and 1/x at 0 are refused', () => {
    expect(of('abs(x)', 0, 1).ok).toBe(false)
    expect(of('ln(x)', 0, 2).ok).toBe(false)
    expect(of('1/x', 0, 2).ok).toBe(false)
  })
  it('a bad degree or centre gives a message', () => {
    for (const n of [-1, 9, 1.5, NaN]) expect(of('x', 0, n).ok).toBe(false)
    expect(of('x', NaN, 2).ok).toBe(false)
  })
})

describe('the text', () => {
  it('uses fractions where they are exact and decimals where not', () => {
    expect(fraction(1 / 6)).toEqual({ p: 1, q: 6 })
    expect(fraction(Math.PI)).toBeNull()
    expect(polynomialText([0, 0, 0], 0)).toBe('0')
    expect(polynomialText([-1, 2], -1)).toBe('−1 + 2(x + 1)')
    expect(polynomialText([Math.E, Math.E], 1)).toBe('2.71828 + 2.71828·(x − 1)')
  })
})

describe('very long derivatives', () => {
  it('are refused with a message instead of freezing the page', () => {
    const r = of('tan(x)', 0, 8)
    expect(r.ok).toBe(false)
    expect(r.ok === false && r.message).toMatch(/too long/)
    expect(of('tan(x)', 0, 5).ok).toBe(true)
    expect(of('exp(-x^2)', 0, 8).ok).toBe(true)
  })
})

describe('the page', () => {
  it('has a Taylor toggle off by default, a degree slider and a centre taken from the selected point', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync('src/explorer/view.ts', 'utf8')
    expect(src).not.toMatch(/id="explorer-taylor-on"[^>]*checked/)
    expect(src).toMatch(/taylorCentre = store\.getState\(\)\.selectedX/)
    expect(src).toMatch(/dots: true \}\)/)
  })
})
