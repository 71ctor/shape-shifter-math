import { describe, it, expect } from 'vitest'
import { DEFAULT_VIEW, zoomView } from '../src/graph.ts'
import { pixelToX, xToPixel, pointerToX, clampX, nextX, visibleRange, X_LIMIT } from '../src/explorer/pointer.ts'
import { createExplorerState } from '../src/explorer/state.ts'
import { derivative } from '../src/engine/derivative.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { vi } from 'vitest'

describe('pixel and x', () => {
  it('pixel to x and back gives the same x within one pixel', () => {
    for (const width of [320, 600, 1000]) {
      for (const view of [DEFAULT_VIEW, zoomView(DEFAULT_VIEW, 0.5), { cx: 3, cy: 0, half: 4 }]) {
        for (let px = 0; px <= width; px += 37) {
          const back = xToPixel(view, pixelToX(view, px, width), width)
          expect(Math.abs(back - px)).toBeLessThan(1)
        }
      }
    }
  })
  it('the left edge is the smallest x and the right edge the largest', () => {
    expect(pixelToX(DEFAULT_VIEW, 0, 500)).toBe(-10)
    expect(pixelToX(DEFAULT_VIEW, 500, 500)).toBe(10)
    expect(pixelToX(DEFAULT_VIEW, 250, 500)).toBe(0)
  })
  it('a drag outside the canvas stays inside the visible range', () => {
    expect(pointerToX(DEFAULT_VIEW, -300, 500)).toBe(-10)
    expect(pointerToX(DEFAULT_VIEW, 9000, 500)).toBe(10)
  })
  it('rounds to 0.01', () => {
    expect(pointerToX(DEFAULT_VIEW, 251.3, 500)).toBe(0.05)
  })
  it('never goes past the limit even when far zoomed out and panned', () => {
    const view = { cx: 1000, cy: 0, half: 100 }
    const [lo, hi] = visibleRange(view)
    expect(lo).toBeLessThanOrEqual(X_LIMIT)
    expect(hi).toBe(X_LIMIT)
    expect(clampX(5000, view)).toBe(X_LIMIT)
  })
})

describe('keys', () => {
  it('arrows move by a small step, shift by a big step', () => {
    expect(nextX(1, 'ArrowRight', false, DEFAULT_VIEW)).toBe(1.1)
    expect(nextX(1, 'ArrowLeft', false, DEFAULT_VIEW)).toBe(0.9)
    expect(nextX(1, 'ArrowRight', true, DEFAULT_VIEW)).toBe(2)
    expect(nextX(1, 'ArrowLeft', true, DEFAULT_VIEW)).toBe(0)
    expect(nextX(1, 'ArrowUp', false, DEFAULT_VIEW)).toBe(1.1)
    expect(nextX(1, 'ArrowDown', false, DEFAULT_VIEW)).toBe(0.9)
  })
  it('steps shrink when zoomed in', () => {
    const view = zoomView(DEFAULT_VIEW, 0.1)
    expect(nextX(0, 'ArrowRight', false, view)).toBe(0.01)
  })
  it('Home resets to 1, other keys do nothing', () => {
    expect(nextX(7, 'Home', false, DEFAULT_VIEW)).toBe(1)
    expect(nextX(7, 'a', false, DEFAULT_VIEW)).toBeNull()
  })
  it('stops at the edge of the visible range', () => {
    expect(nextX(10, 'ArrowRight', true, DEFAULT_VIEW)).toBe(10)
    expect(nextX(-10, 'ArrowLeft', true, DEFAULT_VIEW)).toBe(-10)
  })
  it('repeated small steps do not drift (0.1 steps stay on the 0.01 grid)', () => {
    let x = 0
    for (let i = 0; i < 30; i++) x = nextX(x, 'ArrowRight', false, DEFAULT_VIEW)!
    expect(x).toBe(3)
  })
})

describe('moving the point never recomputes the derivative', () => {
  it('drag and key moves only call setSelectedX', () => {
    const derive = vi.fn(derivative)
    const parse = vi.fn(parseFunction)
    const store = createExplorerState('x^2', { derive, parse })
    const deriveCalls = derive.mock.calls.length
    const parseCalls = parse.mock.calls.length
    let x = store.getState().selectedX
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home']) {
      x = nextX(x, key, false, DEFAULT_VIEW)!
      store.setSelectedX(x)
    }
    store.setSelectedX(pointerToX(DEFAULT_VIEW, 400, 500))
    expect(derive.mock.calls.length).toBe(deriveCalls)
    expect(parse.mock.calls.length).toBe(parseCalls)
  })
})
