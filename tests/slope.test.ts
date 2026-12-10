// Tests for the slope maths behind Simulation 2 (src/maths.ts).
import { describe, it, expect } from 'vitest'
import { FUNCTIONS, slopeAt, tangentLine, slopeExplanation, slopeText } from '../src/maths.ts'

// Slope measured the slow way: rise over a tiny run on each side.
const numericSlope = (fname: string, x: number, h = 1e-6) =>
  (FUNCTIONS[fname].fn(x + h) - FUNCTIONS[fname].fn(x - h)) / (2 * h)

describe('slopeAt', () => {
  it('matches the measured slope for x² and sin x', () => {
    for (const fname of ['square', 'sine']) {
      for (const x of [-3.5, -1, 0, 0.25, 1.57, 2, 4]) {
        expect(slopeAt(fname, x)).toBeCloseTo(numericSlope(fname, x), 5)
      }
    }
  })

  it('gives the known values', () => {
    expect(slopeAt('square', 3)).toBe(6) // 2x
    expect(slopeAt('square', 0)).toBe(0)
    expect(slopeAt('sine', 0)).toBe(1) // cos 0
    expect(slopeAt('abs', -2)).toBe(-1)
    expect(slopeAt('abs', 2)).toBe(1)
  })

  it('has no single slope at the corner of |x|', () => {
    expect(slopeAt('abs', 0)).toBeNull()
    expect(tangentLine('abs', 0)).toBeNull()
    expect(slopeText('abs', 0)).toBe('none (corner)')
  })
})

describe('tangentLine', () => {
  it('touches the curve at the point and has the same slope', () => {
    const line = tangentLine('square', 1.5)!
    expect(line(1.5)).toBeCloseTo(2.25) // passes through (1.5, 1.5²)
    expect(line(2.5) - line(1.5)).toBeCloseTo(3) // slope 2 × 1.5 = 3
  })
})

describe('slopeExplanation', () => {
  it('says which way the curve goes, and why', () => {
    expect(slopeExplanation('square', 2)).toContain('going up, so the slope is positive')
    expect(slopeExplanation('square', 2)).toContain('2 × 2 = 4')
    expect(slopeExplanation('square', -1)).toContain('going down, so the slope is negative')
    expect(slopeExplanation('sine', 1.5708)).toContain('flat, so the slope is 0')
    expect(slopeExplanation('sine', 1.57)).toContain('going up') // 0.0008 shows as 0.0008, not 0
    expect(slopeExplanation('abs', 0)).toContain('sharp corner')
  })
})
