// Tests for the zoom and pan maths in src/graph.ts.
import { describe, it, expect } from 'vitest'
import {
  DEFAULT_VIEW, MIN_HALF, MAX_HALF, zoomView, panView, screenToWorld, niceStep, ticks, formatTick, describeView, breakBetween, worldToScreen, curveSegments,
} from '../src/graph.ts'

describe('zoomView', () => {
  it('zooms in and out around the centre', () => {
    expect(zoomView(DEFAULT_VIEW, 0.5)).toEqual({ cx: 0, cy: 0, half: 5 })
    expect(zoomView(DEFAULT_VIEW, 2)).toEqual({ cx: 0, cy: 0, half: 20 })
  })

  it('stops at the most zoomed in and most zoomed out views', () => {
    expect(zoomView(DEFAULT_VIEW, 0.001).half).toBe(MIN_HALF)
    expect(zoomView(DEFAULT_VIEW, 1000).half).toBe(MAX_HALF)
  })

  it('keeps the point under the mouse in the same place on screen', () => {
    const w = 600
    const anchor = screenToWorld(DEFAULT_VIEW, 450, 150, w, w) // a point right of and above the centre
    const zoomed = zoomView(DEFAULT_VIEW, 0.5, anchor)
    const after = screenToWorld(zoomed, 450, 150, w, w)
    expect(after.x).toBeCloseTo(anchor.x)
    expect(after.y).toBeCloseTo(anchor.y)
  })
})

describe('panView and screenToWorld', () => {
  it('moves the centre and keeps the zoom', () => {
    expect(panView(DEFAULT_VIEW, 3, -2)).toEqual({ cx: 3, cy: -2, half: 10 })
  })

  it('maps the screen corners and centre to the view edges', () => {
    const v = panView(zoomView(DEFAULT_VIEW, 0.5), 2, 1) // x from −3 to 7, y from −4 to 6
    expect(screenToWorld(v, 0, 0, 400, 400)).toEqual({ x: -3, y: 6 })
    expect(screenToWorld(v, 400, 400, 400, 400)).toEqual({ x: 7, y: -4 })
    expect(screenToWorld(v, 200, 200, 400, 400)).toEqual({ x: 2, y: 1 })
    expect(describeView(v)).toBe('x from −3 to 7, y from −4 to 6')
  })
})

describe('axis labels adapt to the view', () => {
  it('picks a nice gap between labels', () => {
    expect(niceStep(20)).toBe(2) // default view: like before
    expect(niceStep(2)).toBeCloseTo(0.2) // zoomed in
    expect(niceStep(200)).toBe(20) // zoomed out
    expect(niceStep(40)).toBe(5)
  })

  it('lists the labels in view without floating point noise', () => {
    expect(ticks(-1, 1, 0.2)).toEqual([-1, -0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 1])
    expect(ticks(-3, 7, 2)).toEqual([-2, 0, 2, 4, 6])
    expect(ticks(0, 1, 0.25)).toEqual([0, 0.25, 0.5, 0.75, 1]) // minor grid when labels are 0.5 apart
  })

  it('writes labels with the right number of decimals', () => {
    expect(formatTick(0.4, 0.2)).toBe('0.4')
    expect(formatTick(-20, 20)).toBe('−20')
    expect(formatTick(3, 0.5)).toBe('3') // no "3.0"
    expect(formatTick(2.5, 0.5)).toBe('2.5')
  })
})

describe('breakBetween (no line across an asymptote)', () => {
  it('breaks the line across an asymptote but not along a steep curve', () => {
    expect(breakBetween(-500, 900, 600)).toBe(true) // 1/x jumping from far above to far below
    expect(breakBetween(900, -500, 600)).toBe(true) // and the other way
    expect(breakBetween(-50, 30, 600)).toBe(false) // one point on screen
    expect(breakBetween(700, 900, 600)).toBe(false) // both below, same side
  })
})

describe('worldToScreen', () => {
  it('is the exact opposite of screenToWorld', () => {
    const v = panView(zoomView(DEFAULT_VIEW, 0.5), 2, 1)
    for (const [px, py] of [[0, 0], [400, 400], [123, 321]]) {
      const w = screenToWorld(v, px, py, 400, 400)
      const back = worldToScreen(v, w.x, w.y, 400, 400)
      expect(back.x).toBeCloseTo(px)
      expect(back.y).toBeCloseTo(py)
    }
  })
})

describe('curveSegments (honest curves)', () => {
  const W = 600
  const H = 600
  const worldX = (sx: number) => (sx / W) * 2 * DEFAULT_VIEW.half - DEFAULT_VIEW.half
  // True when any drawn piece has a segment between two points that straddle world x.
  const crosses = (segs: Array<Array<[number, number]>>, x: number) =>
    segs.some((s) => s.some((p, i) => i > 0 && worldX(s[i - 1][0]) < x && worldX(p[0]) > x))
  const pointCount = (segs: Array<Array<[number, number]>>) => segs.reduce((n, s) => n + s.length, 0)

  it('breaks at NaN and infinite values', () => {
    const segs = curveSegments((x) => (x === 0 ? NaN : x), DEFAULT_VIEW, W, H)
    expect(segs.length).toBeGreaterThanOrEqual(1)
    expect(curveSegments(() => Infinity, DEFAULT_VIEW, W, H)).toEqual([])
    expect(curveSegments(() => NaN, DEFAULT_VIEW, W, H)).toEqual([])
  })
  it('does not join 1/x across the pole', () => {
    expect(crosses(curveSegments((x) => 1 / x, DEFAULT_VIEW, W, H), 0)).toBe(false)
  })
  it('does not join tan(x) across its poles', () => {
    const segs = curveSegments(Math.tan, DEFAULT_VIEW, W, H)
    for (const k of [-3, -2, -1, 0, 1, 2]) expect(crosses(segs, Math.PI / 2 + k * Math.PI)).toBe(false)
  })
  it('draws sqrt only for x >= 0 and log only for x > 0', () => {
    const sq = curveSegments(Math.sqrt, DEFAULT_VIEW, W, H)
    expect(pointCount(sq)).toBeGreaterThan(0)
    for (const s of sq) for (const p of s) expect(worldX(p[0])).toBeGreaterThanOrEqual(-1e-9)
    const lg = curveSegments(Math.log10, DEFAULT_VIEW, W, H)
    for (const s of lg) for (const p of s) expect(worldX(p[0])).toBeGreaterThan(0)
    expect(curveSegments((x) => Math.log10(-Math.abs(x) - 1), DEFAULT_VIEW, W, H)).toEqual([])
  })
  it('does not break a steep continuous curve such as x^3 at a wide zoom', () => {
    const wide = { cx: 0, cy: 0, half: 100 }
    expect(curveSegments((x) => x ** 3, wide, W, H).length).toBe(1)
    expect(curveSegments((x) => x ** 3, DEFAULT_VIEW, W, H).length).toBe(1)
  })
  it('does not draw a stray line when only one sample near the pole is on screen', () => {
    // 1/x with the pole at x = 0 and a view whose samples straddle it unevenly.
    const view = { cx: 0.013, cy: 0, half: 10 }
    expect(crosses(curveSegments((x) => 1 / x, { ...view, cx: 0 }, W, H), 0)).toBe(false)
    const segs = curveSegments((x) => 1 / (x - 0.0123), view, W, H)
    for (const s of segs) for (let i = 1; i < s.length; i++) expect(Math.abs(s[i][1] - s[i - 1][1])).toBeLessThan(H * 3)
  })
})
