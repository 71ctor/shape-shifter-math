import { describe, it, expect } from 'vitest'
import { fitView } from '../src/lab/fit.ts'

const fallback = { cx: 0, cy: 0, half: 10 }
const showsPoint = (v: { cx: number; cy: number; half: number }, x: number, y: number, aspect: number) =>
  Math.abs(x - v.cx) <= v.half && Math.abs(y - v.cy) <= v.half / aspect

describe('fitView', () => {
  it('frames the roots and the vertex of a parabola', () => {
    const v = fitView([(x) => (x - 2) * (x - 6)], 4 / 3, fallback)
    for (const [x, y] of [[2, 0], [6, 0], [4, -4], [0, 12]]) expect(showsPoint(v, x, y, 4 / 3), `${x},${y}`).toBe(true)
    expect(v.half).toBeLessThan(30) // zoomed in, not stuck at a huge view
  })
  it('zooms in for a small curve and out for a large one', () => {
    const small = fitView([(x) => 0.1 * (x * x - 1)], 1, fallback)
    const big = fitView([(x) => (x - 20) * (x + 20)], 1, fallback)
    expect(small.half).toBeLessThan(big.half)
    expect(small.half).toBeLessThan(5)
  })
  it('handles a straight line, a curve with an asymptote, and nothing at all', () => {
    expect(fitView([(x) => 2 * x + 1], 1, fallback).half).toBeGreaterThan(0.5)
    const h = fitView([(x) => 1 / x], 1, fallback)
    expect(Number.isFinite(h.half) && h.half < 1000).toBe(true)
    expect(fitView([], 1, fallback)).toEqual(fallback)
  })
  it('never returns NaN for a curve with no values', () => {
    const v = fitView([() => NaN], 1, fallback)
    expect(Number.isFinite(v.cx) && Number.isFinite(v.cy) && Number.isFinite(v.half)).toBe(true)
  })
})
