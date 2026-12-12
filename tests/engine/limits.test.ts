import { describe, it, expect } from 'vitest'
import { limitAt, sideLimit, describeLimit, limitTable, TABLE_STEPS } from '../../src/engine/limits.ts'
import { parseFunction } from '../../src/engine/expression.ts'

const fn = (t: string) => { const p = parseFunction(t); if (!p.ok) throw new Error(t); return p.fn }
const lim = (t: string, a: number) => limitAt(fn(t), a)

describe('the ticket cases', () => {
  it('sin(x)/x at 0: both sides near 1, a hole, f(0) undefined', () => {
    const r = lim('sin(x)/x', 0)
    expect(r.status).toBe('hole')
    expect(r.value).toBeCloseTo(1, 6)
    expect(r.fa).toBeNaN()
    expect(describeLimit(r, 0).join(' ')).toMatch(/limit is about 1\..*undefined.*hole/)
  })
  it('1/x at 0: left goes to minus infinity, right to plus infinity', () => {
    const r = lim('1/x', 0)
    expect(r.status).toBe('infinite')
    expect(r.left).toEqual({ kind: 'infinite', sign: -1 })
    expect(r.right).toEqual({ kind: 'infinite', sign: 1 })
  })
  it('abs(x)/x at 0: left -1, right 1, a jump', () => {
    const r = lim('abs(x)/x', 0)
    expect(r.status).toBe('jump')
    expect(r.left).toEqual({ kind: 'finite', value: -1 })
    expect(r.right).toEqual({ kind: 'finite', value: 1 })
    expect(describeLimit(r, 0).join(' ')).toMatch(/jumps/)
  })
  it('x^2 at 2: the limit 4 equals f(2), continuous', () => {
    const r = lim('x^2', 2)
    expect(r.status).toBe('continuous')
    expect(r.value).toBeCloseTo(4, 6)
    expect(r.fa).toBe(4)
  })
})

describe('other shapes', () => {
  it('(x^2-1)/(x-1) at 1 is a hole with limit 2', () => {
    const r = lim('(x^2-1)/(x-1)', 1)
    expect(r.status).toBe('hole')
    expect(r.value).toBeCloseTo(2, 4)
  })
  it('1/x^2 at 0 goes to plus infinity on both sides', () => {
    const r = lim('1/x^2', 0)
    expect([r.left, r.right]).toEqual([{ kind: 'infinite', sign: 1 }, { kind: 'infinite', sign: 1 }])
  })
  it('sqrt(x) at 0 has values on one side only, and the estimate there is 0', () => {
    const r = lim('sqrt(x)', 0)
    expect(r.status).toBe('one-sided')
    expect(r.left).toEqual({ kind: 'no-values' })
    expect(r.right.kind === 'finite' && r.right.value).toBeCloseTo(0, 6)
  })
  it('sin(1/x) at 0 does not settle', () => {
    expect(lim('sin(1/x)', 0).status).toBe('unsettled')
  })
  it('ln(x) at 0 is never given a finite limit', () => {
    expect(sideLimit(fn('ln(x)'), 0, 1).kind).not.toBe('finite')
  })
  it('a value that differs from the limit', () => {
    const r = limitAt((x) => (x === 0 ? 5 : x), 0)
    expect(r.status).toBe('differs')
    expect(describeLimit(r, 0).join(' ')).toMatch(/not continuous/)
  })
  it('a far away point is scaled', () => {
    expect(lim('x', 1000).value).toBeCloseTo(1000, 1)
  })
  it('every limit sentence says it is an estimate and never states a bare limit', () => {
    for (const [t, a] of [['x^2', 2], ['sin(x)/x', 0], ['1/x', 0], ['abs(x)/x', 0], ['sqrt(x)', 0]] as const) {
      const text = describeLimit(lim(t, a), a).join(' ')
      expect(text).toMatch(/Numerical estimate/)
      expect(text).not.toMatch(/limit (at x = \S+ )?is (?!about)/)
    }
  })
})

describe('the table', () => {
  it('lists x and f(x) on both sides for 0.1, 0.01, 0.001, 0.0001', () => {
    const rows = limitTable(fn('x^2'), 2)
    expect(rows.length).toBe(TABLE_STEPS)
    expect(rows[0].leftX).toBeCloseTo(1.8, 12) // scaled by |a| = 2
    expect(rows[0].rightY).toBeCloseTo(4.84, 12)
    expect(limitTable(fn('x'), 0).map((r) => r.h)).toEqual([0.1, 0.01, 0.001, 0.0001])
  })
})

describe('the page', () => {
  it('has a limit mode that is off by default, with a walking step, a table and a hole ring', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync('src/explorer/view.ts', 'utf8')
    expect(src).toMatch(/id="explorer-limit-on"/)
    expect(src).not.toMatch(/id="explorer-limit-on"[^>]*checked/)
    expect(src).toMatch(/r\.status === 'hole'/)
    expect(src).toMatch(/explorer-limit-rows/)
  })
})
