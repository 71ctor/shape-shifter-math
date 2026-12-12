// Tests for the zoom and pan maths in src/graph.ts.
import { describe, it, expect } from 'vitest'
import {
  DEFAULT_VIEW, MIN_HALF, MAX_HALF, zoomView, panView, screenToWorld, niceStep, ticks, formatTick, describeView, breakBetween, worldToScreen,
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
