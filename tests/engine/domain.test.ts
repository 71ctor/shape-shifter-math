import { describe, it, expect } from 'vitest'
import { analyseDomain, horizontalLimit } from '../../src/engine/domain.ts'
import { parseFunction } from '../../src/engine/expression.ts'

const fn = (t: string) => { const p = parseFunction(t); if (!p.ok) throw new Error(t); return p.fn }
const of = (t: string) => analyseDomain(fn(t), -10, 10)
const starts = (t: string) => of(t).text.replace(' (checked numerically on the visible range only).', '')

describe('the ticket cases', () => {
  it('sqrt(x): band for x < 0 and "x ≥ 0"', () => {
    const d = of('sqrt(x)')
    expect(d.gaps).toEqual([[-10, 0]])
    expect(starts('sqrt(x)')).toBe('Defined for x ≥ 0')
    expect(d.poles).toEqual([])
  })
  it('1/(x-2): a line at 2 and y = 0', () => {
    const d = of('1/(x-2)')
    expect(d.poles.length).toBe(1)
    expect(d.poles[0]).toBeCloseTo(2, 9)
    expect(d.horizontal).toEqual([0])
    expect(starts('1/(x-2)')).toBe('Defined for x ≠ 2')
  })
  it('log(x): band for x ≤ 0', () => {
    const d = of('log(x)')
    expect(d.gaps.length).toBe(1)
    expect(d.gaps[0][0]).toBe(-10)
    expect(d.gaps[0][1]).toBeCloseTo(0, 9)
    expect(starts('log(x)')).toBe('Defined for x > 0')
    expect(d.horizontal).toEqual([])
  })
  it('sin(x)/x: a hole, never a vertical line', () => {
    const d = of('sin(x)/x')
    expect(d.poles).toEqual([])
    expect(d.holes).toEqual([0])
    expect(starts('sin(x)/x')).toBe('Defined for x ≠ 0')
    expect(d.horizontal).toEqual([0])
  })
})

describe('other shapes', () => {
  it('(x^2-1)/(x-1) has a hole and no line', () => {
    const d = of('(x^2-1)/(x-1)')
    expect(d.poles).toEqual([])
    expect(d.holes).toEqual([1])
  })
  it('poles between samples are found, odd and even', () => {
    for (const t of ['1/(x-0.3001)', '1/(x-0.3001)^2']) {
      const d = of(t)
      expect(d.poles.length, t).toBe(1)
      expect(d.poles[0]).toBeCloseTo(0.3001, 6)
    }
  })
  it('tan(x) has several lines and no horizontal asymptote', () => {
    const d = of('tan(x)')
    expect(d.poles.length).toBe(6)
    expect(d.horizontal).toEqual([])
  })
  it('a jump is not a pole', () => {
    expect(of('abs(x)/x').poles).toEqual([])
  })
  it('no lines for smooth or slowly growing functions', () => {
    for (const t of ['x^2', 'sin(x)', 'x^3 - 3x']) expect(of(t).poles, t).toEqual([])
    for (const t of ['x^2', 'sin(x)', 'log(x)', 'sqrt(x)', 'x']) expect(of(t).horizontal, t).toEqual([])
    expect(of('x^2').text).toMatch(/every x in view/)
  })
  it('(x+1)/x goes to 1, and a function with no values says so', () => {
    expect(of('(x+1)/x').horizontal).toEqual([1])
    expect(horizontalLimit(fn('exp(x)'), -1)).toBe(0)
    expect(of('sqrt(-1-x^2)').text).toMatch(/No values/)
  })
  it('sqrt(4-x^2) is a closed interval', () => {
    expect(starts('sqrt(4-x^2)')).toBe('Defined for −2 ≤ x ≤ 2')
  })
})
