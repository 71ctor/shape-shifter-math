import { describe, it, expect } from 'vitest'
import { secantAt, hFromSlider, sliderFromH, secantText, H_MIN, H_MAX } from '../../src/engine/secant.ts'
import { parseFunction } from '../../src/engine/expression.ts'
import { createExplorerState } from '../../src/explorer/state.ts'
import { readFileSync } from 'node:fs'

const fn = (t: string) => { const p = parseFunction(t); if (!p.ok) throw new Error(t); return p.fn }

describe('secantAt', () => {
  const sq = fn('x^2')
  it('x^2 at 3: h = 1 gives 7, h = 0.1 gives 6.1', () => {
    const a = secantAt(sq, 3, 1)
    const b = secantAt(sq, 3, 0.1)
    expect(a.kind === 'secant' && a.slope).toBeCloseTo(7, 12)
    expect(b.kind === 'secant' && b.slope).toBeCloseTo(6.1, 10)
  })
  it('the line passes through both points', () => {
    const r = secantAt(sq, 3, 1)
    if (r.kind !== 'secant') throw new Error('secant')
    expect(r.slope * 3 + r.intercept).toBeCloseTo(9, 12)
    expect(r.slope * 4 + r.intercept).toBeCloseTo(16, 12)
  })
  it('the gap to the exact slope 6 shrinks as h shrinks', () => {
    let last = Infinity
    for (const h of [2, 1, 0.5, 0.1, 0.01, 0.001]) {
      const r = secantAt(sq, 3, h)
      if (r.kind !== 'secant') throw new Error('secant')
      const gap = Math.abs(r.slope - 6)
      expect(gap).toBeCloseTo(h, 6) // for x^2 the gap equals h
      expect(gap).toBeLessThan(last)
      last = gap
    }
  })
  it('a negative h works and gives the slope from the left', () => {
    const r = secantAt(sq, 3, -0.1)
    expect(r.kind === 'secant' && r.slope).toBeCloseTo(5.9, 10)
  })
  it('1/x at -0.5 with h = 0.5 has no value at 0: a reason and no line', () => {
    const r = secantAt(fn('1/x'), -0.5, 0.5)
    expect(r.kind).toBe('undefined')
    expect(r.kind === 'undefined' && r.reason).toMatch(/no value at x \+ h = 0/)
  })
  it('no value at x, bad x and bad h give reasons', () => {
    expect(secantAt(fn('1/x'), 0, 1).kind).toBe('undefined')
    expect(secantAt(sq, NaN, 1).kind).toBe('undefined')
    expect(secantAt(sq, 1, 0).kind).toBe('undefined')
    expect(secantAt(sq, 1, NaN).kind).toBe('undefined')
    expect(secantAt(fn('sqrt(x)'), 0.5, -1).kind).toBe('undefined')
  })
})

describe('the h slider', () => {
  it('runs from 2 down to 0.001 on a log scale and round trips', () => {
    expect(hFromSlider(0)).toBe(H_MAX)
    expect(hFromSlider(1)).toBe(H_MIN)
    expect(hFromSlider(-5)).toBe(H_MAX)
    expect(hFromSlider(9)).toBe(H_MIN)
    for (const h of [1, 0.1, 0.01]) expect(hFromSlider(sliderFromH(h))).toBeCloseTo(h, 2)
    expect(hFromSlider(0.5)).toBeCloseTo(0.0447, 3) // the geometric middle
  })
})

describe('the secant text', () => {
  it('labels the secant approximate and f′(x) exact', () => {
    const r = secantAt(fn('x^2'), 3, 0.1)
    const t = secantText(r, 6)
    expect(t.secant).toBe('6.1 (approximate)')
    expect(t.exact).toBe('6 (exact)')
    expect(t.gap).toBe('0.1')
  })
  it('shows the reason and no gap when there is no secant, and off when hidden', () => {
    const t = secantText(secantAt(fn('1/x'), -0.5, 0.5), -4)
    expect(t.secant).toBe('none')
    expect(t.gap).toBe('')
    expect(t.note).not.toBe('')
    expect(secantText(null, 6).secant).toBe('off')
  })
})

describe('moving the point', () => {
  it('uses only f: the secant at a new x needs no new derivative', () => {
    const store = createExplorerState('x^2')
    const d = store.getState().derivativeFn
    store.setSelectedX(2)
    const s = store.getState()
    expect(s.derivativeFn).toBe(d) // same derivative object: not recomputed
    const r = secantAt(s.fn!, s.selectedX, 0.001)
    expect(r.kind === 'secant' && r.slope).toBeCloseTo(4.001, 6)
  })
  it('the explorer draws the secant dotted, with the ring at x + h, from f only', () => {
    const src = readFileSync('src/explorer/view.ts', 'utf8')
    expect(src).toMatch(/dots: true/)
    expect(src).toMatch(/secantAt\(s\.fn,/)
  })
})
