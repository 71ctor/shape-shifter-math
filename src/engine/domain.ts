// domain.ts: where f has values on the visible range, where it blows up (vertical asymptotes), where it has
// a hole, and its horizontal asymptotes. All of it numerical, from samples. Pure, no DOM.
// A vertical line is only reported where the limit engine (limits.ts) finds a side that grows without bound,
// so a hole such as sin(x)/x at 0 never gets one.
import { limitAt } from './limits.ts'
import { poleBetween } from './poles.ts'

export type Fn = (x: number) => number

export const COLUMNS = 800
export const FAR = [1e4, 31623, 1e5, 1e6] // |x| where a horizontal asymptote is checked
export const FAR_AGREE = 1e-3
const MAX_CANDIDATES = 60
const MAX_PARTS = 6 // parts named in the sentence

export interface Interval {
  from: number
  to: number
  fromIn: boolean // f has a value at `from`
  toIn: boolean
}

export interface DomainInfo {
  intervals: Interval[] // where f has values, within [a, b]
  gaps: Array<[number, number]> // ranges without values, to shade
  poles: number[] // vertical asymptotes
  holes: number[]
  horizontal: number[] // y values, at most two
  text: string
}

const tidy = (x: number) => {
  const r = Number(x.toFixed(9))
  return r === 0 ? 0 : r
}
const short = (v: number) => String(Number(v.toPrecision(4))).replace('-', '−')

// The edge between x with a value (inside) and x without (outside).
function edge(f: Fn, inside: number, outside: number): number {
  let lo = inside
  let hi = outside
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2
    if (Number.isFinite(f(m))) lo = m
    else hi = m
  }
  const snapped = tidy(lo)
  return Math.abs(snapped - lo) < 1e-7 ? snapped : lo
}

// The x of the largest |f| between l and r (for a pole that does not change sign, like 1/x^2).
function peak(f: Fn, l: number, r: number): number {
  const size = (x: number) => (Number.isFinite(f(x)) ? Math.abs(f(x)) : Infinity)
  for (let i = 0; i < 80; i++) {
    const m1 = l + (r - l) / 3
    const m2 = r - (r - l) / 3
    if (size(m1) < size(m2)) l = m1
    else r = m2
  }
  return (l + r) / 2
}

function blowsUp(f: Fn, x: number): boolean {
  const r = limitAt(f, x)
  return r.left.kind === 'infinite' || r.right.kind === 'infinite'
}

// The value f settles on as x goes to plus (dir 1) or minus (dir -1) infinity, or null.
export function horizontalLimit(f: Fn, dir: 1 | -1): number | null {
  const ys = FAR.map((x) => f(dir * x))
  if (!ys.every(Number.isFinite)) return null
  const last = ys[ys.length - 1]
  const scale = Math.max(1, Math.abs(last))
  for (let i = 0; i < ys.length - 1; i++) if (Math.abs(ys[i] - last) > FAR_AGREE * scale) return null
  // The differences must not grow again, or the function is still moving.
  if (Math.abs(last - ys[2]) > Math.abs(ys[1] - ys[0]) + 1e-9 * scale) return null
  return Math.abs(last) < FAR_AGREE ? 0 : Number(last.toFixed(3))
}

export function analyseDomain(f: Fn, a: number, b: number): DomainInfo {
  const xs: number[] = []
  const ys: number[] = []
  for (let i = 0; i <= COLUMNS; i++) {
    const x = tidy(i === COLUMNS ? b : a + ((b - a) * i) / COLUMNS)
    xs.push(x)
    ys.push(f(x))
  }
  const ok = ys.map(Number.isFinite)

  // Runs of samples with values, with their edges found by halving.
  let runs: Interval[] = []
  for (let i = 0; i <= COLUMNS; i++) {
    if (!ok[i]) continue
    let j = i
    while (j < COLUMNS && ok[j + 1]) j++
    const from = i === 0 ? xs[0] : edge(f, xs[i], xs[i - 1])
    const to = j === COLUMNS ? xs[COLUMNS] : edge(f, xs[j], xs[j + 1])
    runs.push({ from, to, fromIn: Number.isFinite(f(from)), toIn: Number.isFinite(f(to)) })
    i = j
  }

  // Places that could be a pole: the ends of runs, sign changes that grow, and peaks of |f|.
  const candidates: number[] = []
  for (const r of runs) {
    if (r.from > a) candidates.push(r.from)
    if (r.to < b) candidates.push(r.to)
  }
  for (let i = 0; i < COLUMNS; i++) {
    if (!ok[i] || !ok[i + 1]) continue
    if (Math.sign(ys[i]) * Math.sign(ys[i + 1]) < 0) {
      const at = poleBetween(f, xs[i], ys[i], xs[i + 1], ys[i + 1])
      if (at !== null) {
        // poleBetween is rough (8 halvings): halve on until the sign change is pinned down.
        let lo = xs[i]
        let hi = xs[i + 1]
        for (let k = 0; k < 60; k++) {
          const m = (lo + hi) / 2
          const fm = f(m)
          if (!Number.isFinite(fm)) { lo = hi = m; break }
          if (Math.sign(fm) === Math.sign(ys[i])) lo = m
          else hi = m
        }
        candidates.push((lo + hi) / 2)
      }
    } else if (i > 0 && ok[i - 1] && Math.abs(ys[i]) > Math.abs(ys[i - 1]) && Math.abs(ys[i]) > Math.abs(ys[i + 1]) && Math.abs(ys[i]) > 10 * Math.max(1, b - a)) {
      candidates.push(peak(f, xs[i - 1], xs[i + 1]))
    }
  }

  const poles: number[] = []
  for (const c of candidates.slice(0, MAX_CANDIDATES)) {
    const x = Number.isFinite(f(tidy(c))) ? c : tidy(c)
    if (!poles.some((p) => Math.abs(p - x) < (b - a) / COLUMNS) && blowsUp(f, x)) poles.push(x)
  }
  poles.sort((p, q) => p - q)

  // A pole inside a run splits it.
  for (const p of poles) {
    runs = runs.flatMap((r) => (p > r.from + 1e-7 && p < r.to - 1e-7 ? [{ ...r, to: p, toIn: false }, { ...r, from: p, fromIn: false }] : [r]))
  }

  // Gaps to shade, and single missing points (holes).
  const gaps: Array<[number, number]> = []
  const holes: number[] = []
  const width = (b - a) / COLUMNS / 100
  const ends = [{ to: a, toIn: true }, ...runs]
  const starts = [...runs, { from: b, fromIn: true }]
  for (let i = 0; i < starts.length; i++) {
    const l = ends[i].to
    const r = starts[i].from
    if (r - l > width) gaps.push([l, r])
    else if (i > 0 && i < runs.length) {
      const at = tidy((l + r) / 2)
      if (!Number.isFinite(f(at)) && !poles.some((p) => Math.abs(p - at) < 1e-6)) holes.push(at)
    }
  }

  const horizontal: number[] = []
  const constant = ok.every(Boolean) && ys.every((y) => y === ys[0])
  if (!constant) {
    for (const dir of [1, -1] as const) {
      const v = horizontalLimit(f, dir)
      if (v !== null && !horizontal.includes(v)) horizontal.push(v)
    }
  }

  return { intervals: runs, gaps, poles, holes, horizontal, text: domainText(runs, a, b) }
}

// "Defined for x ≥ 0", "Defined for x ≠ 2", or the intervals joined with "or".
export function domainText(runs: Interval[], a: number, b: number): string {
  const tail = ' (checked numerically on the visible range only)'
  if (runs.length === 0) return `No values in the visible range${tail}.`
  const atA = (r: Interval) => r.from <= a && r.fromIn
  const atB = (r: Interval) => r.to >= b && r.toIn
  // Only single points are missing.
  const points: number[] = []
  let onlyPoints = atA(runs[0]) && atB(runs[runs.length - 1]) && runs.length > 1
  for (let i = 1; onlyPoints && i < runs.length; i++) {
    if (runs[i].from - runs[i - 1].to < (b - a) / COLUMNS / 100) points.push((runs[i].from + runs[i - 1].to) / 2)
    else onlyPoints = false
  }
  if (onlyPoints) {
    const list = points.slice(0, MAX_PARTS).map((p) => `x ≠ ${short(tidy(p))}`).join(' and ')
    return `Defined for ${list}${points.length > MAX_PARTS ? ' and more' : ''}${tail}.`
  }
  const part = (r: Interval): string => {
    if (atA(r) && atB(r)) return 'every x in view'
    if (atA(r)) return `x ${r.toIn ? '≤' : '<'} ${short(r.to)}`
    if (atB(r)) return `x ${r.fromIn ? '≥' : '>'} ${short(r.from)}`
    return `${short(r.from)} ${r.fromIn ? '≤' : '<'} x ${r.toIn ? '≤' : '<'} ${short(r.to)}`
  }
  const parts = runs.slice(0, MAX_PARTS).map(part)
  return `Defined for ${parts.join(' or ')}${runs.length > MAX_PARTS ? ' or more parts' : ''}${tail}.`
}
