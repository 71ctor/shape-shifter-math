import { describe, it, expect } from 'vitest'
import { curveSegments, polesBetween, EXTRA_EVALS_MAX, MAX_BISECT, MIN_HALF, MAX_HALF, type View } from '../src/graph.ts'

const W = 600
const H = 400

// True when some piece has two neighbouring points on opposite sides of the world x = c.
function crosses(segments: Array<Array<[number, number]>>, view: View, c: number): boolean {
  const sx = ((c - (view.cx - view.half)) / (2 * view.half)) * W
  return segments.some((seg) => seg.some((p, i) => i > 0 && (seg[i - 1][0] - sx) * (p[0] - sx) < 0))
}

function counted(fn: (x: number) => number) {
  const f = Object.assign((x: number) => (f.calls++, fn(x)), { calls: 0 })
  return f
}

describe('poles between samples', () => {
  const view: View = { cx: 0, cy: 0, half: 10 }
  it('1/(x - 0.3337) draws no line across 0.3337 even when no sample hits it', () => {
    const c = 0.3337
    expect(crosses(curveSegments((x) => 1 / (x - c), view, W, H), view, c)).toBe(false)
  })
  it('a small pole, 0.001/(x - c), is also not joined', () => {
    for (const c of [0.3337, -2.71, 5.123]) {
      expect(crosses(curveSegments((x) => 0.001 / (x - c), view, W, H), view, c), String(c)).toBe(false)
    }
  })
  it('1/(x - c) for 20 values of c in the view: no piece crosses c', () => {
    let seed = 12345
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    for (let i = 0; i < 20; i++) {
      const c = -9.5 + rand() * 19
      expect(crosses(curveSegments((x) => 1 / (x - c), view, W, H), view, c), `c = ${c}`).toBe(false)
    }
  })
  it('tan(x) has no joined piece across a pole at every zoom', () => {
    for (let half = MIN_HALF; half <= MAX_HALF; half *= 1.5) {
      const v: View = { cx: 0.37, cy: 0, half }
      const segs = curveSegments(Math.tan, v, W, H)
      const lo = v.cx - half
      const hi = v.cx + half
      for (let k = Math.ceil((lo - Math.PI / 2) / Math.PI); Math.PI / 2 + k * Math.PI <= hi && k < 40; k++) {
        const pole = Math.PI / 2 + k * Math.PI
        expect(crosses(segs, v, pole), `half ${half}, pole ${pole}`).toBe(false)
      }
    }
  })
  it('smooth curves are not broken by mistake', () => {
    for (const fn of [(x: number) => x ** 3, Math.exp, (x: number) => Math.sin(50 * x), Math.sin, (x: number) => x * x * x - x]) {
      const v: View = { cx: 0, cy: 0, half: 3 }
      const segs = curveSegments(fn, v, W, H)
      // every column is defined (exp and sin(50x) stay finite), so one piece of 601 points is expected
      expect(segs.length, fn.toString()).toBe(1)
      expect(segs[0].length).toBe(W + 1)
    }
  })
  it('a zero crossing is not a pole', () => {
    expect(polesBetween((x) => x, -1, -1, 1, 1, () => true)).toBe(false)
    expect(polesBetween((x) => 1 / x, -1, -1, 1, 1, () => true)).toBe(true)
    expect(polesBetween((x) => 1 / x, -1, -1, 1, 1, () => false)).toBe(false) // no budget: joined, as before
  })
  it('extra evaluations are capped', () => {
    for (const fn of [(x: number) => Math.sin(300 * x), Math.tan, (x: number) => 1 / x, (x: number) => Math.sin(1 / x)]) {
      const f = counted(fn)
      curveSegments(f, { cx: 0, cy: 0, half: 10 }, W, H)
      // one per pixel column, plus the shared budget (the edge search and the pole search both use it)
      expect(f.calls).toBeLessThanOrEqual(W + 1 + EXTRA_EVALS_MAX)
    }
    expect(MAX_BISECT).toBe(8)
  })
})

describe('domain edges', () => {
  it('sqrt(x) starts at x = 0 on the axis, not one column later', () => {
    const v: View = { cx: 0, cy: 0, half: 10 }
    const segs = curveSegments(Math.sqrt, v, W, H)
    expect(segs.length).toBe(1)
    const [x0] = segs[0][0]
    expect(Math.abs(x0 - W / 2)).toBeLessThan(0.2)
  })
  it('log(x) reaches down to the edge and stays one piece', () => {
    const segs = curveSegments(Math.log10, { cx: 0, cy: 0, half: 10 }, W, H)
    expect(segs.length).toBe(1)
  })
})
