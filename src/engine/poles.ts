// poles.ts: finds poles between samples. Pure maths, no DOM or canvas code, shared by the graph and by
// the integration engine. A pole shows as a sign change where |f| grows as the interval narrows.
export type Fn = (x: number) => number

export const MAX_BISECT = 8 // halvings of one interval

// Where f has a pole between xa and xb, whose samples ya and yb differ in sign, or null. The interval is
// halved, keeping the half where the sign still flips. A zero crossing makes |f| shrink there, a pole makes
// it grow. `spend` takes one evaluation from a budget and says false when it is used up (then: null).
export function poleBetween(fn: Fn, xa: number, ya: number, xb: number, yb: number, spend: () => boolean = () => true): number | null {
  const before = Math.max(Math.abs(ya), Math.abs(yb))
  let la = xa, lb = xb, fa = ya, fb = yb
  for (let i = 0; i < MAX_BISECT; i++) {
    if (!spend()) return null
    const m = (la + lb) / 2
    const fm = fn(m)
    if (!Number.isFinite(fm)) return m // the function is undefined in between
    if (fm === 0) return null // an exact zero: a crossing
    if (Math.sign(fa) * Math.sign(fm) < 0) { lb = m; fb = fm } else { la = m; fa = fm }
  }
  return Math.max(Math.abs(fa), Math.abs(fb)) > before ? (la + lb) / 2 : null
}

export const SCAN_COLUMNS = 400 // how many samples findPole takes across an interval

// The first pole of f on [a, b], or null. Scans SCAN_COLUMNS + 1 equal steps and tests every sign change.
export function findPole(fn: Fn, a: number, b: number, columns = SCAN_COLUMNS): number | null {
  let px = a
  let py = fn(a)
  for (let i = 1; i <= columns; i++) {
    const x = i === columns ? b : a + ((b - a) * i) / columns
    const y = fn(x)
    if (Number.isFinite(py) && Number.isFinite(y) && Math.sign(py) * Math.sign(y) < 0) {
      const at = poleBetween(fn, px, py, x, y)
      if (at !== null) return at
    }
    px = x
    py = y
  }
  return null
}
