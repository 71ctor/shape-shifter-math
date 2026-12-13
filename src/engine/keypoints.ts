// keypoints.ts: roots of a function on a range, and from them the key points of f: x-intercepts (roots of f),
// turning points (roots of f') and inflection points (roots of f'' where it changes sign). Pure maths, no DOM.
// Roots are found by sampling, then bisection on a sign change. A root where the function touches 0 without
// crossing is found by a ternary search on |g|. A sign change next to a pole is not a root (poleBetween).
// The result is numerical (about 1e-12 for a crossing); nothing here is a symbolic root.
import { poleBetween } from './poles.ts'

export type Fn = (x: number) => number

export const COLUMNS = 800 // samples across the range
export const BISECT = 60 // halvings of a sign change interval
export const TOUCH_TOL = 1e-9 // a touching root counts when |g| gets below this (relative to max(1, samples))

export interface Root {
  x: number
  kind: 'cross' | 'touch'
  // For a crossing: the sign of g just before and just after, so a caller can tell max from min.
  before: -1 | 0 | 1
  after: -1 | 0 | 1
}

export function findRoots(g: Fn, a: number, b: number, columns = COLUMNS): Root[] {
  if (!(a < b) || !Number.isFinite(a) || !Number.isFinite(b)) return []
  const xs: number[] = []
  const ys: number[] = []
  for (let i = 0; i <= columns; i++) {
    const x = i === columns ? b : a + ((b - a) * i) / columns
    xs.push(x)
    ys.push(g(x))
  }
  const roots: Root[] = []
  const sign = (v: number) => (Math.sign(v) as -1 | 0 | 1)
  for (let i = 0; i <= columns; i++) {
    const y = ys[i]
    if (!Number.isFinite(y)) continue
    // An exact zero at a sample.
    if (y === 0) {
      const l = i > 0 && Number.isFinite(ys[i - 1]) ? sign(ys[i - 1]) : 0
      const r = i < columns && Number.isFinite(ys[i + 1]) ? sign(ys[i + 1]) : 0
      // A run of zeros (a flat zero function) is not a point: skip when a neighbour is also exactly 0.
      if (l === 0 && i > 0 && ys[i - 1] === 0) continue
      if (r === 0 && i < columns && ys[i + 1] === 0) continue
      if (l !== 0 && r !== 0 && l !== r) roots.push({ x: xs[i], kind: 'cross', before: l, after: r })
      else roots.push({ x: xs[i], kind: 'touch', before: l, after: r })
      continue
    }
    if (i === 0) continue
    const py = ys[i - 1]
    if (!Number.isFinite(py) || py === 0) continue
    // A sign change between two samples: bisect, unless it is a pole.
    if (Math.sign(py) * Math.sign(y) < 0) {
      if (poleBetween(g, xs[i - 1], py, xs[i], y) !== null) continue
      let lo = xs[i - 1]
      let hi = xs[i]
      let flo = py
      for (let k = 0; k < BISECT; k++) {
        const m = (lo + hi) / 2
        const fm = g(m)
        if (!Number.isFinite(fm)) break
        if (fm === 0) { lo = hi = m; break }
        if (Math.sign(fm) === Math.sign(flo)) { lo = m; flo = fm } else hi = m
      }
      roots.push({ x: (lo + hi) / 2, kind: 'cross', before: sign(py), after: sign(y) })
      continue
    }
    // A touching root between samples: |g| has a dip at i - 1 .. i + 1 without a sign change. Looked for at sample i.
    if (i >= 1 && i < columns && Number.isFinite(ys[i + 1]) && Math.sign(py) === Math.sign(y) && Math.sign(y) === Math.sign(ys[i + 1])) {
      const ay = Math.abs(y)
      if (ay < Math.abs(py) && ay <= Math.abs(ys[i + 1])) {
        let lo = xs[i - 1]
        let hi = xs[i + 1]
        for (let k = 0; k < 100; k++) {
          const m1 = lo + (hi - lo) / 3
          const m2 = hi - (hi - lo) / 3
          if (Math.abs(g(m1)) < Math.abs(g(m2))) hi = m2
          else lo = m1
        }
        const x = (lo + hi) / 2
        const gv = g(x)
        const scale = Math.max(1, Math.abs(py), ay, Math.abs(ys[i + 1]))
        if (Number.isFinite(gv) && Math.abs(gv) <= TOUCH_TOL * scale) {
          roots.push({ x, kind: 'touch', before: sign(py), after: sign(ys[i + 1]) })
        }
      }
    }
  }
  return roots
}

export type KeyKind = 'intercept' | 'maximum' | 'minimum' | 'flat' | 'inflection'

export interface KeyPoint {
  kind: KeyKind
  x: number
  y: number // f(x)
}

export const KEY_LABEL: Record<KeyKind, string> = {
  intercept: 'x-intercept',
  maximum: 'maximum',
  minimum: 'minimum',
  flat: 'flat point',
  inflection: 'inflection point',
}

// Short text for a label on the graph.
export const KEY_SHORT: Record<KeyKind, string> = { intercept: 'x-int', maximum: 'max', minimum: 'min', flat: 'flat', inflection: 'inflection' }

const same = (a: number, b: number) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a))

// All key points of f on [a, b], sorted by x. `fp` and `fpp` may be null (then no turning or inflection points).
// A root of f' is a maximum or minimum only when f' changes sign there; a root where f' touches 0 without
// changing sign is a flat point (x^3 at 0). A root of f'' is an inflection point only when f'' changes sign.
export function keyPoints(f: Fn, fp: Fn | null, fpp: Fn | null, a: number, b: number): KeyPoint[] {
  const out: KeyPoint[] = []
  const add = (kind: KeyKind, x: number) => {
    const y = f(x)
    if (!Number.isFinite(y)) return
    if (out.some((p) => p.kind === kind && same(p.x, x))) return
    out.push({ kind, x, y: kind === 'intercept' ? 0 : y })
  }
  for (const r of findRoots(f, a, b)) add('intercept', r.x)
  if (fp) {
    for (const r of findRoots(fp, a, b)) {
      if (r.kind === 'cross') add(r.before > 0 && r.after < 0 ? 'maximum' : 'minimum', r.x)
      else add('flat', r.x)
    }
  }
  if (fpp) {
    for (const r of findRoots(fpp, a, b)) if (r.kind === 'cross') add('inflection', r.x)
  }
  return out.sort((p, q) => p.x - q.x || p.kind.localeCompare(q.kind))
}

const three = (v: number) => (Math.abs(v) < 5e-4 ? '0.000' : v.toFixed(3)).replace('-', '−')

// One line for the readout, with 3 decimals.
export function describeKeyPoint(p: KeyPoint): string {
  if (p.kind === 'intercept') return `x-intercept at x = ${three(p.x)}`
  return `${KEY_LABEL[p.kind][0].toUpperCase()}${KEY_LABEL[p.kind].slice(1)} at x = ${three(p.x)}, f = ${three(p.y)}`
}
