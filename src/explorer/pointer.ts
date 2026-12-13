// pointer.ts: pure helpers for moving the selected point (pixel to x, key steps, clamping).
// No DOM code here, so it is unit tested. view.ts connects it to pointer and key events.
import { screenToWorld, worldToScreen, type View } from '../graph.ts'

export const X_LIMIT = 100 // the point never goes further than this from 0
export const DEFAULT_X = 1 // Home resets to this

const ROUND = 100 // x is rounded to 0.01

// The x the learner can reach: what is on screen, and never beyond X_LIMIT.
export function visibleRange(view: View): [number, number] {
  const limit = (v: number) => Math.min(X_LIMIT, Math.max(-X_LIMIT, v))
  return [limit(view.cx - view.half), limit(view.cx + view.half)]
}

export function clampX(x: number, view: View): number {
  const [lo, hi] = visibleRange(view)
  const rounded = Math.round(x * ROUND) / ROUND
  return Math.min(hi, Math.max(lo, rounded))
}

// Canvas pixel column to world x (the canvas is `width` pixels wide).
export function pixelToX(view: View, px: number, width: number): number {
  return screenToWorld(view, px, 0, width, width).x
}

// World x back to a canvas pixel column.
export function xToPixel(view: View, x: number, width: number): number {
  return worldToScreen(view, x, 0, width, width).x
}

// Where a pointer at `px` puts the point: converted, clamped and rounded.
export function pointerToX(view: View, px: number, width: number): number {
  return clampX(pixelToX(view, px, width), view)
}

export const SMALL_DIVISOR = 100 // small step: 1/100 of the half width (0.1 at the default view)
export const BIG_DIVISOR = 10 // big step: 1/10 of the half width (1 at the default view)

// The new x for a key press, or null when the key does nothing.
export function nextX(current: number, key: string, shift: boolean, view: View): number | null {
  const small = view.half / SMALL_DIVISOR
  const big = view.half / BIG_DIVISOR
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return clampX(current + (shift ? big : small), view)
    case 'ArrowLeft':
    case 'ArrowDown':
      return clampX(current - (shift ? big : small), view)
    case 'PageUp':
      return clampX(current + big, view)
    case 'PageDown':
      return clampX(current - big, view)
    case 'Home':
      return clampX(DEFAULT_X, view)
    default:
      return null
  }
}
