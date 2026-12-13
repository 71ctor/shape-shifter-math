// fit.ts: a view that shows the interesting part of some curves. Pure maths, no DOM.
import type { View } from '../graph.ts'
import { zeros, extrema, yIntercept } from './keypoints.ts'

type Fn = (x: number) => number

const SEARCH = 30 // key points are looked for between -30 and 30
const MARGIN = 1.3 // leave a little room around everything
const MIN_HALF = 0.5
const MAX_HALF = 1000

// The view (centre and half width) that frames the zeros, turning points and y intercepts of `curves`,
// and the part of each curve between them. `aspect` is canvas width divided by height.
// With nothing to frame it returns `fallback`.
export function fitView(curves: Fn[], aspect: number, fallback: View): View {
  const xs: number[] = []
  const ys: number[] = []
  for (const fn of curves) {
    for (const p of [...zeros(fn, -SEARCH, SEARCH), ...extrema(fn, -SEARCH, SEARCH), ...yIntercept(fn, -SEARCH, SEARCH)]) {
      xs.push(p.x)
      ys.push(p.y)
    }
  }
  let xLo = Math.min(0, ...xs)
  let xHi = Math.max(0, ...xs)
  if (!xs.length) { xLo = -5; xHi = 5 }
  if (xHi - xLo < 2) { const mid = (xHi + xLo) / 2; xLo = mid - 1; xHi = mid + 1 }
  // Pad the x range so the curve shows a little beyond the outer key points.
  const pad = (xHi - xLo) * 0.25
  xLo -= pad
  xHi += pad
  // Then add what the curves do over that range, ignoring the extreme 5% (for example near an asymptote).
  const values: number[] = []
  for (const fn of curves) {
    const column: number[] = []
    for (let i = 0; i <= 200; i++) {
      const y = fn(xLo + ((xHi - xLo) * i) / 200)
      if (Number.isFinite(y)) column.push(y)
    }
    column.sort((a, b) => a - b)
    if (column.length) values.push(column[Math.floor(column.length * 0.05)], column[Math.ceil(column.length * 0.95) - 1])
  }
  const all = [...ys, ...values, 0]
  if (!curves.length) return fallback
  const yLo = Math.min(...all)
  const yHi = Math.max(...all)
  const half = Math.min(MAX_HALF, Math.max(MIN_HALF, ((xHi - xLo) / 2) * MARGIN, ((yHi - yLo) / 2) * MARGIN * aspect))
  return { cx: (xLo + xHi) / 2, cy: (yLo + yHi) / 2, half }
}
