import { describe, it, expect } from 'vitest'
import { riemannSum, antiderivative, exactIntegral } from '../../src/engine/integrate.ts'
import { parseFunction } from '../../src/engine/expression.ts'

function p(text: string) {
  const r = parseFunction(text)
  if (!r.ok) throw new Error(r.message)
  return r
}
const sum = (text: string, a: number, b: number, n: number, rule: 'left' | 'right' | 'midpoint') => {
  const r = riemannSum(p(text).fn, a, b, n, rule)
  if (!r.ok) throw new Error(r.message)
  return r.sum
}

describe('riemannSum', () => {
  it('midpoint sum of x^2 on [0, 1] with n = 4 is 0.328125', () => {
    expect(sum('x^2', 0, 1, 4, 'midpoint')).toBeCloseTo(0.328125, 12)
  })
  it('left and right sums of x^2 on [0, 1] with n = 4', () => {
    expect(sum('x^2', 0, 1, 4, 'left')).toBeCloseTo(0.21875, 12)
    expect(sum('x^2', 0, 1, 4, 'right')).toBeCloseTo(0.46875, 12)
  })
  it('approaches the exact area as n grows', () => {
    let last = Infinity
    for (const n of [4, 16, 64, 256, 1000]) {
      const err = Math.abs(sum('x^2', 0, 1, n, 'midpoint') - 1 / 3)
      expect(err).toBeLessThan(last)
      last = err
    }
    expect(last).toBeLessThan(1e-6)
  })
  it('counts area below the axis as negative: integral of x on [-1, 1] is 0', () => {
    expect(sum('x', -1, 1, 10, 'midpoint')).toBeCloseTo(0, 12)
    const r = riemannSum(p('x').fn, -1, 1, 4, 'midpoint')
    if (!r.ok) throw new Error()
    expect(r.rects.filter((q) => q.height < 0).length).toBe(2)
  })
  it('sin on [0, pi] is close to 2', () => {
    expect(sum('sin(x)', 0, Math.PI, 1000, 'midpoint')).toBeCloseTo(2, 5)
  })
  it('gives a clear message for an undefined point, not a number', () => {
    const r = riemannSum(p('1/x').fn, -1, 1, 4, 'midpoint')
    expect(r.ok).toBe(true) // midpoints -0.75, -0.25, 0.25, 0.75 miss 0
    const bad = riemannSum(p('1/x').fn, 0, 1, 4, 'left') // the first rectangle starts at 0
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.message).toMatch(/not defined at x = 0/)
    const log = riemannSum(p('log(x)').fn, -1, 1, 10, 'left')
    expect(log.ok).toBe(false)
  })
  it('rejects bad bounds and n', () => {
    expect(riemannSum(Math.sin, 1, 1, 4, 'left').ok).toBe(false)
    expect(riemannSum(Math.sin, 2, 1, 4, 'left').ok).toBe(false)
    expect(riemannSum(Math.sin, 0, NaN, 4, 'left').ok).toBe(false)
    expect(riemannSum(Math.sin, 0, 1, 0, 'left').ok).toBe(false)
    expect(riemannSum(Math.sin, 0, 1, 2.5, 'left').ok).toBe(false)
    expect(riemannSum(Math.sin, 0, 1, 5000, 'left').ok).toBe(false)
  })
})

describe('antiderivative and exact integrals', () => {
  it('the antiderivative of 2x is x^2', () => {
    const F = antiderivative(p('2x').tree)
    expect(F.ok && F.text).toBe('x^2')
  })
  it('exact integrals match the known values', () => {
    expect(exactIntegral(p('x^2').tree, 0, 1)).toBeCloseTo(1 / 3, 12)
    expect(exactIntegral(p('sin(x)').tree, 0, Math.PI)).toBeCloseTo(2, 12)
    expect(exactIntegral(p('x').tree, -1, 1)).toBeCloseTo(0, 12)
    expect(exactIntegral(p('exp(x)').tree, 0, 1)).toBeCloseTo(Math.E - 1, 12)
    expect(exactIntegral(p('cos(2x)').tree, 0, Math.PI / 4)).toBeCloseTo(0.5, 12)
    expect(exactIntegral(p('3x^2 - 2x + 1').tree, 0, 2)).toBeCloseTo(6, 12)
    expect(exactIntegral(p('x(x + 1)').tree, 0, 1)).toBeCloseTo(1 / 3 + 1 / 2, 12) // product expanded
    expect(exactIntegral(p('5').tree, 1, 3)).toBeCloseTo(10, 12)
  })
  it('F differentiates back to f', async () => {
    const { derivative } = await import('../../src/engine/derivative.ts')
    for (const text of ['x^2', '3x^2 - 2x + 1', 'sin(x)', 'cos(3x)', 'exp(2x + 1)', 'x^3 + 4']) {
      const F = antiderivative(p(text).tree)
      if (!F.ok) throw new Error(text)
      const d = derivative(F.tree)
      if (!d.ok) throw new Error(text)
      const dfn = p(d.text).fn
      const f = p(text).fn
      for (const x of [-1.3, 0.2, 2]) expect(dfn(x), `${text} at ${x}`).toBeCloseTo(f(x), 9)
    }
  })
  it('returns no exact value when no antiderivative is known', () => {
    for (const text of ['tan(x)', 'x*exp(x)', 'sqrt(x)', 'sin(x^2)', 'abs(x)', '1/x^2', '1/sin(x)']) {
      expect(antiderivative(p(text).tree).ok, text).toBe(false)
      expect(exactIntegral(p(text).tree, 1, 2), text).toBeNull()
    }
  })
})
