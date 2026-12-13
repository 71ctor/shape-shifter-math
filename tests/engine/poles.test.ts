import { describe, it, expect } from 'vitest'
import { findPole, poleBetween } from '../../src/engine/poles.ts'
import { riemannSum } from '../../src/engine/integrate.ts'
import { parseFunction } from '../../src/engine/expression.ts'

const fn = (text: string) => {
  const r = parseFunction(text)
  if (!r.ok) throw new Error(r.message)
  return r.fn
}

describe('findPole', () => {
  it('finds the pole of 1/(x - 0.3337) near 0.3337', () => {
    const at = findPole(fn('1/(x - 0.3337)'), 0, 1)
    expect(at).not.toBeNull()
    expect(Math.abs(at! - 0.3337)).toBeLessThan(0.01)
  })
  it('finds the pole of tan(x) at pi/2 on [0, 2]', () => {
    expect(Math.abs(findPole(Math.tan, 0, 2)! - Math.PI / 2)).toBeLessThan(0.01)
  })
  it('finds no pole for smooth functions and zero crossings', () => {
    for (const t of ['x', 'x^3', 'sin(x)', 'exp(x)', '1/x', 'sin(50x)', 'x^2 - 1']) {
      expect(findPole(fn(t), t === '1/x' ? 1 : -3, t === '1/x' ? 2 : 3), t).toBeNull()
    }
  })
  it('1/x on [-1, 1] has a pole at 0', () => {
    expect(Math.abs(findPole(fn('1/x'), -1.01, 1)!)).toBeLessThan(0.02)
  })
  it('has no DOM dependency and honours an empty budget', () => {
    expect(poleBetween((x) => 1 / x, -1, -1, 1, 1, () => false)).toBeNull()
  })
})

describe('riemannSum refuses a pole', () => {
  it('1/(x - 0.3337) on [0, 1] with n = 10 gives the pole message', () => {
    const r = riemannSum(fn('1/(x - 0.3337)'), 0, 1, 10, 'midpoint')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.message).toMatch(/pole near x = 0\.33/)
  })
  it('tan(x) on [0, 2] gives the pole message', () => {
    const r = riemannSum(Math.tan, 0, 2, 10, 'midpoint')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.message).toMatch(/pole near x = 1\.5/)
  })
  it('1/x on [1, 2] still sums to about ln 2', () => {
    const r = riemannSum(fn('1/x'), 1, 2, 200, 'midpoint')
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.sum).toBeCloseTo(Math.LN2, 4)
  })
  it('smooth functions with a zero crossing are still summed', () => {
    const r = riemannSum(fn('x'), -1, 1, 10, 'midpoint')
    expect(r.ok).toBe(true)
  })
})
