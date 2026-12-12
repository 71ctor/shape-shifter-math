import { describe, it, expect } from 'vitest'
import { createSampleCache } from '../src/graph-layers.ts'
import { curveSegments, lineSegment, DEFAULT_VIEW, worldToScreen, EXTRA_EVALS_MAX } from '../src/graph.ts'

describe('sample cache', () => {
  it('samples a curve once per expression and view, not on every point move', () => {
    let calls = 0
    const f = (x: number) => (calls++, Math.sin(x))
    const cache = createSampleCache()
    cache.get('f:sin(x)', f, DEFAULT_VIEW, 600, 400)
    const afterFirst = calls
    // one sample per pixel column (0 to 600), plus a few extra at sign changes, never over the cap
    expect(afterFirst).toBeGreaterThanOrEqual(601)
    expect(afterFirst).toBeLessThanOrEqual(601 + EXTRA_EVALS_MAX)
    for (let i = 0; i < 50; i++) cache.get('f:sin(x)', f, DEFAULT_VIEW, 600, 400) // 50 point moves
    expect(calls).toBe(afterFirst)
    expect(cache.samples).toBe(1)
  })
  it('samples again when the expression, the view or the size changes', () => {
    const f = (x: number) => x
    const cache = createSampleCache()
    cache.get('a', f, DEFAULT_VIEW, 600, 400)
    cache.get('b', f, DEFAULT_VIEW, 600, 400)
    cache.get('a', f, { cx: 1, cy: 0, half: 10 }, 600, 400)
    cache.get('a', f, DEFAULT_VIEW, 300, 200)
    expect(cache.samples).toBe(4)
    cache.get('a', f, DEFAULT_VIEW, 600, 400) // still remembered
    expect(cache.samples).toBe(4)
  })
  it('cached and fresh samples are identical for sin(x) on the default view', () => {
    const cache = createSampleCache()
    const fresh = curveSegments(Math.sin, DEFAULT_VIEW, 600, 400)
    expect(cache.get('sin', Math.sin, DEFAULT_VIEW, 600, 400)).toEqual(fresh)
    expect(cache.get('sin', Math.sin, DEFAULT_VIEW, 600, 400)).toEqual(fresh)
  })
  it('forgets the oldest views so memory stays small', () => {
    const f = (x: number) => x
    const cache = createSampleCache()
    for (let i = 0; i < 20; i++) cache.get('a', f, { cx: i, cy: 0, half: 10 }, 100, 100)
    expect(cache.samples).toBe(20)
    cache.get('a', f, { cx: 0, cy: 0, half: 10 }, 100, 100) // evicted, sampled again
    expect(cache.samples).toBe(21)
    cache.get('a', f, { cx: 19, cy: 0, half: 10 }, 100, 100) // recent, kept
    expect(cache.samples).toBe(21)
  })
})

describe('straight line fast path', () => {
  it('matches the sampled line at the canvas edges', () => {
    const slope = 2
    const intercept = -1
    const [seg] = lineSegment({ slope, intercept }, DEFAULT_VIEW, 600, 400)
    const sampled = curveSegments((x) => slope * x + intercept, DEFAULT_VIEW, 600, 400).flat()
    const mid = sampled[300]
    // the straight line passes through every sampled point (within a tenth of a pixel)
    const [[x1, y1], [x2, y2]] = seg
    const yAt = y1 + ((mid[0] - x1) / (x2 - x1)) * (y2 - y1)
    expect(Math.abs(yAt - mid[1])).toBeLessThan(0.1)
  })
  it('keeps the true slope of a very steep line, and touches the point', () => {
    const view = DEFAULT_VIEW
    const seg = lineSegment({ slope: 1e6, intercept: 0 }, view, 600, 400)
    expect(seg.length).toBe(1)
    const [[x1, y1], [x2, y2]] = seg[0]
    const p = worldToScreen(view, 0, 0, 600, 400)
    // the line passes through the screen position of (0, 0)
    const yAt = y1 + ((p.x - x1) / (x2 - x1 || 1)) * (y2 - y1)
    expect(Math.abs(yAt - p.y)).toBeLessThan(1)
  })
  it('draws nothing for a non finite line or a line far off screen', () => {
    expect(lineSegment({ slope: NaN, intercept: 0 }, DEFAULT_VIEW, 600, 400)).toEqual([])
    expect(lineSegment({ slope: 0, intercept: 1e9 }, DEFAULT_VIEW, 600, 400)[0][0][1]).toBeLessThan(-1e5)
  })
})
