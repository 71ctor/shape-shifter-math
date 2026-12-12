import { describe, it, expect } from 'vitest'
import { accumulate, simpson, slopeOfA } from '../../src/engine/accumulate.ts'
import { parseFunction } from '../../src/engine/expression.ts'
import { accumulationLines } from '../../src/explorer/integration.ts'

const fn = (t: string) => { const p = parseFunction(t); if (!p.ok) throw new Error(t); return p.fn }
function acc(t: string, a: number, lo = -5, hi = 5) {
  const r = accumulate(fn(t), a, lo, hi)
  if (!r.ok) throw new Error(r.message)
  return r
}
const sweep = (lo: number, hi: number) => Array.from({ length: 101 }, (_, i) => lo + ((hi - lo) * i) / 100 + (i === 0 || i === 100 ? 0 : 0.0013))

describe('A against known antiderivatives on [-5, 5]', () => {
  it('f = 2x, a = 0 gives x^2 and slope 6 at 3', () => {
    const A = acc('2x', 0)
    for (const x of sweep(-5, 5)) expect(Math.abs(A.at(x) - x * x), `${x}`).toBeLessThan(1e-4)
    expect(slopeOfA(A.at, 3)).toBeCloseTo(6, 3)
    expect(A.stops).toEqual([])
  })
  it('f = cos(x), a = 0 gives sin(x), and the slope of A agrees with f', () => {
    const A = acc('cos(x)', 0)
    for (const x of sweep(-5, 5)) {
      expect(Math.abs(A.at(x) - Math.sin(x))).toBeLessThan(1e-4)
      expect(Math.abs(slopeOfA(A.at, x) - Math.cos(x))).toBeLessThan(1e-3)
    }
  })
  it('f = 1/x, a = 1 gives ln(x) and A stops before 0 with a message', () => {
    const A = acc('1/x', 1)
    for (const x of [0.02, 0.1, 0.5, 1, 2, 5]) expect(Math.abs(A.at(x) - Math.log(x)), `${x}`).toBeLessThan(1e-4)
    expect(A.stops.length).toBe(1)
    expect(A.stops[0].side).toBe('left')
    expect(A.stops[0].x).toBeGreaterThan(0)
    expect(A.stops[0].message).toMatch(/A stops near x/)
    expect(A.at(0)).toBeNaN()
    expect(A.at(-2)).toBeNaN()
  })
  it('a pole between grid points also stops A', () => {
    const A = acc('1/(x - 0.3001)', 2)
    expect(A.stops[0].x).toBeGreaterThan(0.3)
    expect(A.at(0)).toBeNaN()
    const B = acc('1/(x - 0.3001)^2', 2)
    expect(B.at(-1)).toBeNaN()
  })
  it('sqrt(x) stops at its domain edge', () => {
    const A = acc('sqrt(x)', 1)
    expect(A.at(4)).toBeCloseTo((2 / 3) * (8 - 1), 4)
    expect(A.at(-1)).toBeNaN()
    expect(A.stops[0].side).toBe('left')
  })
  it('a start outside the range is allowed, and a start with no value is refused', () => {
    expect(acc('2x', 7).at(6)).toBeCloseTo(36 - 49, 6)
    const r = accumulate(fn('1/x'), 0, -5, 5)
    expect(r.ok === false && r.message).toMatch(/no value at the start/)
    expect(accumulate(fn('x'), NaN, 0, 1).ok).toBe(false)
  })
})

describe('simpson', () => {
  it('is signed and exact for cubics', () => {
    expect(simpson((x) => x ** 3, 0, 2)).toBeCloseTo(4, 12)
    expect(simpson((x) => x ** 3, 2, 0)).toBeCloseTo(-4, 12)
    expect(simpson((x) => x, 1, 1)).toBe(0)
  })
  it('gives null when it cannot be trusted', () => {
    expect(simpson((x) => 1 / x, 0, 1)).toBeNull()
    expect(simpson(() => NaN, 0, 1)).toBeNull()
  })
})

describe('the Integration view text', () => {
  it('shows A, the slope of A next to f(x), and calls A an approximation', () => {
    const r = accumulationLines(acc('2x', 0), fn('2x'), 3)
    expect(r.value).toBeCloseTo(9, 6)
    expect(r.slope).toBeCloseTo(6, 3)
    expect(r.lines.join(' ')).toMatch(/A\(3\) is about 9\. This is a numerical approximation/)
    expect(r.lines.join(' ')).toMatch(/Slope of A at x = 3: about 6\. f\(3\) = 6\./)
  })
  it('says why A stops, past a pole', () => {
    const r = accumulationLines(acc('1/x', 1), fn('1/x'), -2)
    expect(r.value).toBeNaN()
    expect(r.lines.join(' ')).toMatch(/A has no value at x = −2\..*A stops near x/)
  })
  it('shows the message when A cannot start', () => {
    const r = accumulationLines(accumulate(fn('1/x'), 0, -5, 5), fn('1/x'), 1)
    expect(r.lines[0]).toMatch(/no value at the start/)
  })
})
