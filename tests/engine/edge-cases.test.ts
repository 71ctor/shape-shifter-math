// Edge cases: the engine must be honest at the hard points and never throw.
import { describe, it, expect } from 'vitest'
import { parseFunction } from '../../src/engine/expression.ts'
import { derivative } from '../../src/engine/derivative.ts'
import { tangentAt } from '../../src/engine/tangent.ts'
import { compile } from '../../src/lab/evaluate.ts'

function at(text: string, x0: number) {
  const f = parseFunction(text)
  if (!f.ok) throw new Error(f.message)
  const d = derivative(f.tree)
  if (!d.ok) throw new Error(d.message)
  const calc = compile(d.tree)
  return tangentAt(f.fn, (x) => calc({ x }), x0)
}

describe('domains', () => {
  it('1/x at 0 is undefined', () => expect(at('1/x', 0).kind).toBe('undefined'))
  for (const name of ['log', 'ln']) {
    for (const x of [0, -1, -100]) {
      it(`${name}(x) at ${x} is undefined and does not throw`, () => {
        expect(() => at(`${name}(x)`, x)).not.toThrow()
        expect(at(`${name}(x)`, x).kind).toBe('undefined')
      })
    }
  }
  it('sqrt of a negative number is undefined', () => expect(at('sqrt(x)', -4).kind).toBe('undefined'))
  it('asin outside -1 to 1 is undefined', () => expect(at('asin(x)', 2).kind).toBe('undefined'))
})

describe('discontinuities', () => {
  it('tan(x) at pi/2 is not a fake tangent', () => {
    const t = at('tan(x)', Math.PI / 2)
    // pi/2 is not exactly representable: tan is huge but finite there, so it must not claim a
    // small, tidy tangent. Anything but a tangent with a sensible slope is acceptable.
    if (t.kind === 'tangent') expect(Math.abs(t.slope)).toBeGreaterThan(1e10)
    else expect(['undefined', 'vertical', 'not-differentiable']).toContain(t.kind)
  })
  it('tan(x) well away from the poles has a tangent', () => {
    const t = at('tan(x)', 0.5)
    expect(t.kind).toBe('tangent')
    if (t.kind === 'tangent') expect(t.slope).toBeCloseTo(1 / Math.cos(0.5) ** 2, 9)
  })
  it('1/(x-2) at the pole is undefined and just beside it is a tangent', () => {
    expect(at('1/(x-2)', 2).kind).toBe('undefined')
    expect(at('1/(x-2)', 2.5).kind).toBe('tangent')
  })
})

describe('corners and vertical tangents', () => {
  it('abs(x) at 0 is not differentiable', () => expect(at('abs(x)', 0).kind).toBe('not-differentiable'))
  it('abs(x-3) at 3 is not differentiable', () => expect(at('abs(x-3)', 3).kind).toBe('not-differentiable'))
  it('sqrt(x) at 0 is vertical', () => expect(at('sqrt(x)', 0).kind).toBe('vertical'))
  it('x^(1/3) at 0 is vertical, and negative x has a real value (S-25: odd denominator)', () => {
    expect(at('x^(1/3)', 0).kind).toBe('vertical')
    const t = at('x^(1/3)', -8)
    expect(t.kind).toBe('tangent')
    if (t.kind === 'tangent') {
      expect(t.y0).toBeCloseTo(-2, 9)
      expect(t.slope).toBeCloseTo(1 / 12, 9)
    }
  })
  it('cbrt(x) is a real cube root: defined for negative x, vertical at 0', () => {
    const t = at('cbrt(x)', -8)
    expect(t.kind).toBe('tangent')
    if (t.kind === 'tangent') {
      expect(t.y0).toBeCloseTo(-2, 12)
      expect(t.slope).toBeCloseTo(1 / 12, 12)
    }
    expect(at('cbrt(x)', 0).kind).toBe('vertical')
  })
  it('a smooth minimum is not mistaken for a corner', () => {
    const t = at('x^2', 0)
    expect(t.kind).toBe('tangent')
    if (t.kind === 'tangent') expect(t.slope).toBe(0)
  })
})

describe('very large and very small x', () => {
  const texts = ['x^2', 'sin(x)', 'exp(x)', 'ln(x)', '1/x', 'sqrt(x)', 'abs(x)', 'x^3 - x', 'exp(-x^2)', 'tan(x)']
  for (const x of [1e6, 1e-6, -1e6, -1e-6, 1e12, 1e-12, 0]) {
    it(`never throws at x = ${x}`, () => {
      for (const text of texts) {
        expect(() => at(text, x)).not.toThrow()
        const t = at(text, x)
        if (t.kind === 'tangent') {
          expect(Number.isFinite(t.slope)).toBe(true)
          expect(Number.isFinite(t.y0)).toBe(true)
        } else {
          expect(t.reason.length).toBeGreaterThan(0)
        }
      }
    })
  }
  it('exp(x) at 1000 overflows and is reported, not drawn', () => {
    expect(at('exp(x)', 1000).kind).toBe('undefined')
  })
})

describe('parse edge cases', () => {
  for (const text of ['1/0', '0/0', 'ln(0)', '(', ')', 'x^', 'x^^2', '2x3', '..', 'sin()', 'sin(x', 'sin x', '1e5x', 'x y']) {
    it(`"${text}" never throws`, () => {
      expect(() => parseFunction(text)).not.toThrow()
    })
  }
  it('constants without x differentiate to 0', () => {
    const f = parseFunction('5')
    if (!f.ok) throw new Error(f.message)
    const d = derivative(f.tree)
    expect(d.ok && d.text).toBe('0')
  })
})
