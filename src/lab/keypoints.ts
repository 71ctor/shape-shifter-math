// keypoints.ts: zeros, highest and lowest points, and crossings of curves,
// found numerically over the visible x range (no algebra).
//
// The curve is sampled at 1000 steps. Then:
// - a sign change, refined by bisection, is a zero, but only if the value there
//   is really near 0, so the jump across a pole (1/x at 0) is not counted;
// - a change of slope direction, refined by golden-section search, is a
//   highest or lowest point, but only if the curve is continuous right around
//   it, so a pole does not count as one either;
// - a highest or lowest point at y = 0 is also a zero (x² touches 0 at 0);
// - the y axis crossing is just f(0), when x = 0 is on screen.

export interface KeyPoint {
  x: number
  y: number
  kind: 'zero' | 'min' | 'max' | 'cross' | 'yint'
}
type Fn = (x: number) => number

const STEPS = 1000
const round4 = (v: number) => Math.round(v * 1e4) / 1e4 || 0 // "|| 0" turns −0 into 0
const ok = Number.isFinite

function bisect(f: Fn, a: number, b: number): number {
  let fa = f(a)
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2
    const fm = f(m)
    if (Math.sign(fm) === Math.sign(fa)) {
      a = m
      fa = fm
    } else b = m
  }
  return (a + b) / 2
}

// The x in [a, b] where f is smallest.
function goldenMin(f: Fn, a: number, b: number): number {
  const r = (Math.sqrt(5) - 1) / 2
  let c = b - r * (b - a)
  let d = a + r * (b - a)
  for (let i = 0; i < 80; i++) {
    if (f(c) < f(d)) b = d
    else a = c
    c = b - r * (b - a)
    d = a + r * (b - a)
  }
  return (a + b) / 2
}

// Sorted, with points closer than `tol` merged.
function dedupe(xs: number[], tol: number): number[] {
  const out: number[] = []
  for (const x of xs.sort((p, q) => p - q)) if (!out.length || x - out[out.length - 1] > tol) out.push(x)
  return out
}

function sample(f: Fn, xmin: number, xmax: number): { xs: number[]; ys: number[] } {
  const xs: number[] = []
  const ys: number[] = []
  for (let i = 0; i <= STEPS; i++) {
    const x = xmin + ((xmax - xmin) * i) / STEPS
    xs.push(x)
    ys.push(f(x))
  }
  return { xs, ys }
}

export function extrema(fn: Fn, xmin: number, xmax: number): KeyPoint[] {
  const { xs, ys } = sample(fn, xmin, xmax)
  const found: KeyPoint[] = []
  for (let i = 1; i < STEPS; i++) {
    const [y0, y1, y2] = [ys[i - 1], ys[i], ys[i + 1]]
    if (!ok(y0) || !ok(y1) || !ok(y2)) continue
    const isMin = y1 < y0 && y1 <= y2
    const isMax = y1 > y0 && y1 >= y2
    if (!isMin && !isMax) continue
    const g: Fn = isMin ? fn : (x) => -fn(x)
    const x = goldenMin(g, xs[i - 1], xs[i + 1])
    const y = fn(x)
    // Continuous right around it? (A pole would jump hugely within a tiny step.)
    const h = 1e-4
    if (!ok(y) || Math.abs(fn(x - h) - y) > 1e-2 || Math.abs(fn(x + h) - y) > 1e-2) continue
    found.push({ x, y, kind: isMin ? 'min' : 'max' })
  }
  const tol = 1e-6 * (xmax - xmin) + 1e-9
  const xsKept = dedupe(found.map((p) => p.x), tol)
  return xsKept.map((x) => {
    const p = found.find((q) => Math.abs(q.x - x) <= tol)!
    return { x: round4(p.x), y: round4(p.y), kind: p.kind }
  })
}

export function zeros(fn: Fn, xmin: number, xmax: number): KeyPoint[] {
  const { xs, ys } = sample(fn, xmin, xmax)
  // A curve that lies along the axis (or two equal curves, for crossings) has no single zeros.
  if (ys.filter((y) => y === 0).length > STEPS / 2) return []
  const found: number[] = []
  for (let i = 0; i <= STEPS; i++) {
    const y = ys[i]
    if (y === 0) found.push(xs[i])
    if (i === 0) continue
    const prev = ys[i - 1]
    if (!ok(prev) || !ok(y) || prev === 0 || y === 0 || Math.sign(prev) === Math.sign(y)) continue
    const x = bisect(fn, xs[i - 1], xs[i])
    if (Math.abs(fn(x)) < 1e-6) found.push(x) // a real zero, not the jump across a pole
  }
  for (const e of extrema(fn, xmin, xmax)) if (Math.abs(fn(e.x)) < 1e-9) found.push(e.x) // touching zeros
  return dedupe(found, 1e-6 * (xmax - xmin) + 1e-9).map((x) => ({ x: round4(x), y: 0, kind: 'zero' }))
}

export function crossings(f: Fn, g: Fn, xmin: number, xmax: number): KeyPoint[] {
  return zeros((x) => f(x) - g(x), xmin, xmax).map((p) => ({ x: p.x, y: round4(f(p.x)), kind: 'cross' }))
}

// Where the curve crosses the y axis. Left out when it is (0, 0), which is already a zero.
export function yIntercept(fn: Fn, xmin: number, xmax: number): KeyPoint[] {
  const y = round4(fn(0))
  return xmin <= 0 && 0 <= xmax && ok(y) && y !== 0 ? [{ x: 0, y, kind: 'yint' }] : []
}
