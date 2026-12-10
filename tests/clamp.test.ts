// Tests for the number boxes next to the sliders (clampExact in src/sliders.ts).
// Typed values are used exactly: only clamped to the range and rounded to 4 decimals.
import { describe, it, expect } from 'vitest'
import { clampExact, nudge } from '../src/sliders.ts'
import { X_MIN, X_MAX } from '../src/slope.ts'
import { equationText, describeGraph } from '../src/maths.ts'
import { transform, FUNCTIONS } from '../src/maths.ts'

describe('clampExact', () => {
  it('keeps typed values exactly, with no step snapping', () => {
    expect(clampExact(0.67, -3, 3)).toBe(0.67)
    expect(clampExact(1.2345, -3, 3)).toBe(1.2345)
    expect(clampExact(-2.718, -3, 3)).toBe(-2.718)
    expect(clampExact(0.95, -3, 3)).toBe(0.95)
    expect(clampExact(1.35, 0.25, 3)).toBe(1.35)
  })

  it('only clamps to min and max', () => {
    expect(clampExact(9, -3, 3)).toBe(3) // a
    expect(clampExact(0.1, 0.25, 3)).toBe(0.25) // b cannot go below 0.25
    expect(clampExact(-12.5, -5, 5)).toBe(-5) // c and d
    expect(clampExact(-10.2, X_MIN, X_MAX)).toBe(-10) // x in Simulation 2
    expect(clampExact(9.5, X_MIN, X_MAX)).toBe(9.5) // used to stop at 4
  })

  it('rounds to at most 4 decimals to remove float noise', () => {
    expect(clampExact(0.1 + 0.2, -3, 3)).toBe(0.3)
    expect(clampExact(1.23456, -3, 3)).toBe(1.2346)
    expect(Object.is(clampExact(-0.00001, -3, 3), 0)).toBe(true) // never "−0"
  })

  it('returns null for text that is not a number', () => {
    expect(clampExact(NaN, -3, 3)).toBeNull()
    expect(clampExact(Infinity, -3, 3)).toBeNull()
  })
})

describe('exact values reach the equation, the description and the graph', () => {
  const p = { a: 0.67, b: 1.2345, c: -2.718, d: 0 }

  it('writes them exactly in the equation and the description', () => {
    expect(equationText('square', p)).toBe('y = 0.67(1.2345(x + 2.718))²')
    expect(describeGraph('square', p)).toContain('Lowest point at (−2.718, 0)')
  })

  it('uses them exactly in the maths', () => {
    expect(transform(FUNCTIONS.square.fn, p)(-2.718)).toBe(0) // the lowest point sits at x = −2.718
    expect(transform(FUNCTIONS.square.fn, p)(-1.718)).toBeCloseTo(0.67 * 1.2345 ** 2)
  })
})

describe('arrow up and down in the number boxes', () => {
  it('moves by exactly 0.1, rounded to 4 decimals, then clamped', () => {
    expect(nudge(0.67, 1, -3, 3)).toBe(0.77) // not snapped to 0.8
    expect(nudge(1.2345, -1, -3, 3)).toBe(1.1345)
    expect(nudge(-2.718, -1, -3, 3)).toBe(-2.818)
    expect(nudge(0.7, 1, -3, 3)).toBe(0.8) // no float noise (0.7 + 0.1 = 0.7999999999999999)
    expect(nudge(2.95, 1, -3, 3)).toBe(3) // clamped at the top of a
    expect(nudge(0.3, -1, 0.25, 3)).toBe(0.25) // clamped at the bottom of b
  })
})
