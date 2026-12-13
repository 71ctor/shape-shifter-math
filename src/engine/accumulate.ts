// accumulate.ts: the accumulation function A(x) = integral of f from a to x, computed numerically
// (adaptive Simpson), so it is always an approximation. Pure maths, no DOM.
// A stops where f has a pole or no value: beyond that point the area is not a finite number.
import { poleBetween } from './poles.ts'

export type Fn = (x: number) => number

export const CELLS = 800 // cells across the range
export const TOLERANCE = 1e-9 // per cell
export const MAX_DEPTH = 18
export const MAX_AREA = 1e8 // a cell or a total larger than this is treated as running away

export interface Stop {
  side: 'left' | 'right'
  x: number // the last x where A is known
  message: string
}

export type Accumulation =
  | { ok: true; a: number; from: number; to: number; stops: Stop[]; at: (x: number) => number }
  | { ok: false; message: string }

const short = (v: number) => String(Number(v.toPrecision(4))).replace('-', '−')

// Signed integral from x0 to x1 (x1 may be smaller), or null when it cannot be trusted.
export function simpson(f: Fn, x0: number, x1: number, tolerance = TOLERANCE): number | null {
  const part = (a: number, fa: number, b: number, fb: number) => {
    const m = (a + b) / 2
    const fm = f(m)
    return { m, fm, area: ((b - a) / 6) * (fa + 4 * fm + fb) }
  }
  const step = (a: number, fa: number, b: number, fb: number, whole: { m: number; fm: number; area: number }, tol: number, depth: number): number | null => {
    const l = part(a, fa, whole.m, whole.fm)
    const r = part(whole.m, whole.fm, b, fb)
    if (!Number.isFinite(l.area) || !Number.isFinite(r.area)) return null
    const better = l.area + r.area
    const error = better - whole.area
    if (Math.abs(error) <= 15 * tol) return better + error / 15
    if (depth >= MAX_DEPTH) return null
    const x = step(a, fa, whole.m, whole.fm, l, tol / 2, depth + 1)
    if (x === null) return null
    const y = step(whole.m, whole.fm, b, fb, r, tol / 2, depth + 1)
    return y === null ? null : x + y
  }
  if (x0 === x1) return 0
  const f0 = f(x0)
  const f1 = f(x1)
  if (!Number.isFinite(f0) || !Number.isFinite(f1)) return null
  const whole = part(x0, f0, x1, f1)
  if (!Number.isFinite(whole.area)) return null
  const value = step(x0, f0, x1, f1, whole, tolerance, 0)
  return value === null || Math.abs(value) > MAX_AREA ? null : value
}

export function accumulate(f: Fn, a: number, lo: number, hi: number, cells = CELLS): Accumulation {
  if (![a, lo, hi].every(Number.isFinite) || !(lo < hi)) return { ok: false, message: 'The start a and the range must be numbers.' }
  const from = Math.min(lo, a)
  const to = Math.max(hi, a)
  if (!Number.isFinite(f(a))) return { ok: false, message: `f has no value at the start a = ${short(a)}, so A cannot start there.` }
  const h = (to - from) / cells
  const stops: Stop[] = []

  // Walks away from a and returns A at a + dir*h*k for k = 0, 1, 2, ... and the last x reached.
  const walk = (dir: 1 | -1, end: number): number[] => {
    const totals = [0]
    let total = 0
    let x0 = a
    let y0 = f(a)
    const n = Math.ceil(Math.abs(end - a) / h - 1e-9)
    for (let k = 1; k <= n; k++) {
      const x1 = k === n ? end : a + dir * h * k
      const y1 = f(x1)
      let reason = ''
      if (!Number.isFinite(y1)) reason = 'f has no value or a pole there'
      else if (Math.sign(y0) * Math.sign(y1) < 0 && poleBetween(f, x0, y0, x1, y1) !== null) reason = 'f has a pole there, so the area is not a finite number'
      const piece = reason ? null : simpson(f, x0, x1)
      if (piece === null || Math.abs(total + piece) > MAX_AREA) {
        stops.push({ side: dir === 1 ? 'right' : 'left', x: x0, message: `A stops near x = ${short(x1)}: ${reason || 'the area grows too fast or f is not defined on the way'}.` })
        break
      }
      total += piece
      totals.push(total)
      x0 = x1
      y0 = y1
    }
    return totals
  }
  const right = walk(1, to)
  const left = walk(-1, from)
  const rightEnd = stops.find((s) => s.side === 'right')?.x ?? to
  const leftEnd = stops.find((s) => s.side === 'left')?.x ?? from

  const at = (x: number): number => {
    if (!(x >= leftEnd && x <= rightEnd)) return NaN
    const dir = x >= a ? 1 : -1
    const totals = dir === 1 ? right : left
    const k = Math.min(totals.length - 1, Math.floor(Math.abs(x - a) / h))
    const rest = simpson(f, a + dir * h * k, x)
    return rest === null ? NaN : totals[k] + rest
  }
  return { ok: true, a, from: leftEnd, to: rightEnd, stops, at }
}

// The slope of A at x by a central difference (one sided at the ends). By the Fundamental Theorem it is f(x).
export function slopeOfA(at: (x: number) => number, x: number, h = 1e-4): number {
  const l = at(x - h)
  const r = at(x + h)
  if (Number.isFinite(l) && Number.isFinite(r)) return (r - l) / (2 * h)
  const m = at(x)
  if (Number.isFinite(r)) return (r - m) / h
  if (Number.isFinite(l)) return (m - l) / h
  return NaN
}
