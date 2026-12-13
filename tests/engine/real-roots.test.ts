import { describe, it, expect } from 'vitest'
import { parseFunction } from '../../src/engine/expression.ts'
import { derivative } from '../../src/engine/derivative.ts'
import { createExplorerState } from '../../src/explorer/state.ts'
import { oddRoot } from '../../src/lab/evaluate.ts'
import { parseRow } from '../../src/lab/parse.ts'

const f = (t: string) => {
  const r = parseFunction(t)
  if (!r.ok) throw new Error(r.message)
  return r.fn
}
const slopeAt = (t: string, x: number) => {
  const s = createExplorerState(t)
  s.setSelectedX(x)
  return s.getState()
}

describe('real roots of negative numbers', () => {
  it('x^(1/3) is -2 at -8 and 2 at 8', () => {
    expect(f('x^(1/3)')(-8)).toBeCloseTo(-2, 12)
    expect(f('x^(1/3)')(8)).toBeCloseTo(2, 12)
  })
  it('x^(2/3) is 4 at -8 and at 8', () => {
    expect(f('x^(2/3)')(-8)).toBeCloseTo(4, 12)
    expect(f('x^(2/3)')(8)).toBeCloseTo(4, 12)
  })
  it('x^(1/2) at -4 is still NaN, and so are other even roots', () => {
    expect(f('x^(1/2)')(-4)).toBeNaN()
    expect(f('x^(3/4)')(-16)).toBeNaN()
    expect(f('x^0.5')(-4)).toBeNaN()
  })
  it('negative and larger odd exponents work', () => {
    expect(f('x^(-1/3)')(-8)).toBeCloseTo(-0.5, 12)
    expect(f('x^(5/3)')(-8)).toBeCloseTo(-32, 9)
    expect(f('x^(3/5)')(-32)).toBeCloseTo(-8, 9)
    expect(f('x^(2/6)')(-8)).toBeCloseTo(-2, 12) // reduces to 1/3
    expect(f('x^(1/17)')(-4)).toBeNaN() // q above the limit of 15
  })
  it('whole exponents and non fraction exponents are unchanged', () => {
    expect(f('x^2')(-3)).toBe(9)
    expect(f('x^3')(-2)).toBe(-8)
    expect(f('x^(1/3)')(0)).toBe(0)
    expect(f('2^(1/3)')(1)).toBeCloseTo(Math.cbrt(2), 12)
    expect(f('x^x')(-2.5)).toBeNaN() // not a constant exponent
  })
  it('oddRoot reads the fraction from the tree', () => {
    const exp = (t: string) => {
      const r = parseRow(`x^(${t})`)
      if (!r.ok) throw new Error(t)
      const n = r.relation.left
      return n.type === 'bin' ? oddRoot(n.right) : null
    }
    expect(exp('1/3')).toEqual({ p: 1, q: 3 })
    expect(exp('-2/3')).toEqual({ p: -2, q: 3 })
    expect(exp('4/6')).toEqual({ p: 2, q: 3 })
    expect(exp('1/2')).toBeNull()
    expect(exp('2')).toBeNull()
    expect(exp('0.5')).toBeNull()
  })
})

describe('derivatives agree on both sides', () => {
  it('d/dx x^(1/3) at -8 is 1/12 and at 8 is 1/12', () => {
    expect(slopeAt('x^(1/3)', -8).slope).toBeCloseTo(1 / 12, 9)
    expect(slopeAt('x^(1/3)', 8).slope).toBeCloseTo(1 / 12, 9)
  })
  it('d/dx x^(2/3) at -8 is -1/3 and at 8 is 1/3', () => {
    expect(slopeAt('x^(2/3)', -8).slope).toBeCloseTo(-1 / 3, 9)
    expect(slopeAt('x^(2/3)', 8).slope).toBeCloseTo(1 / 3, 9)
  })
  it('the tangent line at -8 touches the curve', () => {
    const s = slopeAt('x^(1/3)', -8).tangent
    if (!s || s.kind !== 'tangent') throw new Error('no tangent')
    expect(s.y0).toBeCloseTo(-2, 9)
    expect(s.slope).toBeCloseTo(1 / 12, 9)
  })
  it('the symbolic derivative matches a numerical one at many points', () => {
    for (const t of ['x^(1/3)', 'x^(2/3)', 'x^(5/3)', 'x^(-1/3)']) {
      const fn = f(t)
      const d = derivative(parseFunction(t).ok ? (parseFunction(t) as any).tree : null)
      if (!d.ok) throw new Error(t)
      const dfn = f(d.text)
      for (const x of [-27, -8, -1.5, 0.7, 8]) {
        const h = 1e-6 * Math.max(1, Math.abs(x))
        const numeric = (fn(x + h) - fn(x - h)) / (2 * h)
        expect(dfn(x), `${t} at ${x}`).toBeCloseTo(numeric, 5)
      }
    }
  })
})

describe('tangent at 0', () => {
  it('x^(1/3) at 0 is vertical', () => {
    expect(slopeAt('x^(1/3)', 0).tangent?.kind).toBe('vertical')
  })
  it('x^(2/3) at 0 is a cusp, not a tangent line', () => {
    const k = slopeAt('x^(2/3)', 0).tangent?.kind
    expect(['not-differentiable', 'vertical']).toContain(k)
  })
})
