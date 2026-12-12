// Tests for the hover helpers (src/lab/trace.ts).
import { describe, it, expect } from 'vitest'
import { nearestCurve, roundToPixel } from '../../src/lab/trace.ts'

describe('nearestCurve', () => {
  it('picks the closest curve within the tolerance', () => {
    const curves = [{ id: 'a', fn: (x: number) => x }, { id: 'b', fn: (x: number) => x + 1 }]
    expect(nearestCurve(curves, 2, 2.9, 0.5)).toEqual({ id: 'b', x: 2, y: 3 })
    expect(nearestCurve(curves, 2, 5, 0.5)).toBeNull()
  })
})

describe('roundToPixel', () => {
  it('rounds to as many decimals as one pixel can show', () => {
    expect(roundToPixel(1.23456, 0.017)).toBe(1.23) // x from −10 to 10 on about 1200 pixels
    expect(roundToPixel(1.23456, 0.0017)).toBe(1.235)
    expect(roundToPixel(12.6, 0.2)).toBe(12.6)
    expect(roundToPixel(-0.001, 0.017)).toBe(0) // no −0
  })
})
