import { describe, it, expect } from 'vitest'
import { findRoots, keyPoints, describeKeyPoint, type KeyPoint } from '../../src/engine/keypoints.ts'
import { createExplorerState } from '../../src/explorer/state.ts'
import { secondDerivative } from '../../src/explorer/second.ts'

function points(text: string, a = -10, b = 10): KeyPoint[] {
  const s = createExplorerState(text).getState()
  return keyPoints(s.fn!, s.derivativeFn, secondDerivative(s).fn, a, b)
}
const of = (ps: KeyPoint[], kind: string) => ps.filter((p) => p.kind === kind).map((p) => Number(p.x.toFixed(6)))

describe('findRoots', () => {
  it('finds crossings to high precision', () => {
    const r = findRoots((x) => x * x - 2, -5, 5)
    expect(r.map((q) => q.x).sort((p, q) => p - q)).toEqual([-Math.SQRT2, Math.SQRT2].map((v) => expect.closeTo(v, 12)))
    expect(r.every((q) => q.kind === 'cross')).toBe(true)
  })
  it('reports which way a crossing goes', () => {
    const [r] = findRoots((x) => x, -1, 1.3)
    expect([r.before, r.after]).toEqual([-1, 1])
  })
  it('finds a touching root that no sample hits (x - 0.3)^2', () => {
    const r = findRoots((x) => (x - 0.3) * (x - 0.3), -1, 1.1)
    expect(r.length).toBe(1)
    expect(r[0].kind).toBe('touch')
    expect(r[0].x).toBeCloseTo(0.3, 6)
  })
  it('does not call a near miss a root', () => {
    expect(findRoots((x) => x * x + 1e-3, -1, 1)).toEqual([])
    expect(findRoots((x) => x * x + 1, -3, 3)).toEqual([])
  })
  it('skips a pole, and undefined regions', () => {
    expect(findRoots((x) => 1 / x, -5, 5.5)).toEqual([])
    expect(findRoots((x) => Math.tan(x), -1.5, 1.5).map((q) => Number(q.x.toFixed(9)))).toEqual([0])
    expect(findRoots((x) => Math.sqrt(x), -3, 3).every((q) => q.x >= 0)).toBe(true)
  })
  it('a zero function or a bad range gives no roots, and nothing throws', () => {
    expect(findRoots(() => 0, -1, 1)).toEqual([])
    expect(findRoots((x) => x, 1, -1)).toEqual([])
    expect(findRoots(() => NaN, -1, 1)).toEqual([])
    expect(findRoots((x) => x, NaN, 1)).toEqual([])
  })
})

describe('key points of the ticket examples', () => {
  it('x^2 - 4: intercepts at -2 and 2, a minimum at 0, no inflection', () => {
    const p = points('x^2 - 4')
    expect(of(p, 'intercept')).toEqual([-2, 2])
    expect(of(p, 'minimum')).toEqual([0])
    expect(p.find((q) => q.kind === 'minimum')!.y).toBe(-4)
    expect(of(p, 'maximum')).toEqual([])
    expect(of(p, 'flat')).toEqual([])
    expect(of(p, 'inflection')).toEqual([])
  })
  it('x^3 - 3x: max at -1, min at 1, inflection at 0', () => {
    const p = points('x^3 - 3x')
    expect(of(p, 'maximum')).toEqual([-1])
    expect(of(p, 'minimum')).toEqual([1])
    expect(of(p, 'inflection')).toEqual([0])
    expect(p.find((q) => q.kind === 'maximum')!.y).toBeCloseTo(2, 9)
    expect(p.find((q) => q.kind === 'minimum')!.y).toBeCloseTo(-2, 9)
    expect(of(p, 'intercept')).toEqual([-1.732051, 0, 1.732051])
  })
  it('x^3 at 0: f′ = 0 but it is a flat point, not a max or min; it is also an inflection point', () => {
    const p = points('x^3')
    expect(of(p, 'flat')).toEqual([0])
    expect(of(p, 'maximum')).toEqual([])
    expect(of(p, 'minimum')).toEqual([])
    expect(of(p, 'inflection')).toEqual([0])
  })
  it('x^4 at 0 is a minimum (f′ changes sign) and there is no inflection although f″ = 0', () => {
    const p = points('x^4')
    expect(of(p, 'minimum')).toEqual([0])
    expect(of(p, 'flat')).toEqual([])
    expect(of(p, 'inflection')).toEqual([])
  })
  it('1/x has no intercept and no fake root at the pole', () => {
    const p = points('1/x')
    expect(p).toEqual([])
  })
  it('sin(x) on [-4, 4]: intercepts at -pi, 0, pi; a max and a min; an inflection at 0', () => {
    const p = points('sin(x)', -4, 4)
    expect(of(p, 'intercept')).toEqual([-3.141593, 0, 3.141593])
    expect(of(p, 'maximum')).toEqual([1.570796])
    expect(of(p, 'minimum')).toEqual([-1.570796])
    expect(of(p, 'inflection')).toEqual([-3.141593, 0, 3.141593])
  })
  it('only points inside the range are listed', () => {
    expect(of(points('x^2 - 4', 0, 5), 'intercept')).toEqual([2])
    expect(points('x^2 - 4', 3, 5)).toEqual([])
  })
  it('works without f′ and f″ (not differentiable): only intercepts', () => {
    const f = (x: number) => x * x - 1
    expect(keyPoints(f, null, null, -3, 3).map((p) => p.kind)).toEqual(['intercept', 'intercept'])
  })
  it('the label of a root of f′ follows the sign change of f′ (x^3 and x^4 prove it)', () => {
    const cubeFlat = points('x^3').filter((p) => p.kind === 'flat' || p.kind === 'maximum' || p.kind === 'minimum')
    const quartic = points('x^4').filter((p) => p.kind === 'flat' || p.kind === 'maximum' || p.kind === 'minimum')
    expect(cubeFlat.map((p) => p.kind)).toEqual(['flat'])
    expect(quartic.map((p) => p.kind)).toEqual(['minimum'])
    expect(points('-x^4').map((p) => p.kind)).toContain('maximum')
  })
})

describe('the readout text', () => {
  it('uses 3 decimals and a real minus sign', () => {
    expect(describeKeyPoint({ kind: 'maximum', x: -1, y: 2 })).toBe('Maximum at x = −1.000, f = 2.000')
    expect(describeKeyPoint({ kind: 'intercept', x: 1.7320508, y: 0 })).toBe('x-intercept at x = 1.732')
    expect(describeKeyPoint({ kind: 'flat', x: 0, y: 0 })).toBe('Flat point at x = 0.000, f = 0.000')
    expect(describeKeyPoint({ kind: 'inflection', x: -0.0001, y: 0 })).toBe('Inflection point at x = 0.000, f = 0.000')
  })
})
