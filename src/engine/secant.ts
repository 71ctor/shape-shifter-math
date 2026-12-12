// secant.ts: the secant line through (x, f(x)) and (x + h, f(x + h)). Pure maths, no DOM.
// Its slope is (f(x + h) - f(x)) / h. It is only an approximation of the derivative: as h gets
// smaller it gets closer to the exact slope. The exact slope is never computed here.

export type Fn = (x: number) => number

export interface SecantLine {
  kind: 'secant'
  x: number
  h: number
  y0: number // f(x)
  y1: number // f(x + h)
  slope: number
  intercept: number
}

export type SecantResult = SecantLine | { kind: 'undefined'; reason: string }

export const H_MIN = 0.001
export const H_MAX = 2

export function secantAt(f: Fn, x: number, h: number): SecantResult {
  if (!Number.isFinite(x)) return { kind: 'undefined', reason: 'Pick a point on the graph first.' }
  if (!Number.isFinite(h) || h === 0) return { kind: 'undefined', reason: 'The step h must be a number that is not 0.' }
  const y0 = f(x)
  if (!Number.isFinite(y0)) return { kind: 'undefined', reason: 'The function has no value at x, so there is no secant line.' }
  const y1 = f(x + h)
  if (!Number.isFinite(y1)) return { kind: 'undefined', reason: `The function has no value at x + h = ${Number((x + h).toPrecision(6))}, so there is no secant line.` }
  const slope = (y1 - y0) / h
  if (!Number.isFinite(slope)) return { kind: 'undefined', reason: 'The slope between the two points is not a finite number.' }
  return { kind: 'secant', x, h, y0, y1, slope, intercept: y0 - slope * x }
}

// A slider position t from 0 to 1 gives h on a log scale from H_MAX (t = 0) down to H_MIN (t = 1).
export function hFromSlider(t: number): number {
  const c = Math.min(1, Math.max(0, t))
  return Number((H_MAX * Math.pow(H_MIN / H_MAX, c)).toPrecision(3))
}

export function sliderFromH(h: number): number {
  return Math.min(1, Math.max(0, Math.log(h / H_MAX) / Math.log(H_MIN / H_MAX)))
}

export interface SecantText {
  secant: string // "6.1 (approximate)" or "none"
  exact: string // "6 (exact)"
  gap: string // "0.1" or ""
  note: string // why there is no secant, or ''
}

const fmt = (v: number) => (Number.isFinite(v) ? String(Number(v.toPrecision(6))).replace('-', '−') : 'undefined')

// The readout text. `exact` is the symbolic f'(x) from the state, or NaN when there is none.
export function secantText(result: SecantResult | null, exact: number): SecantText {
  const exactText = Number.isFinite(exact) ? `${fmt(exact)} (exact)` : 'undefined'
  if (!result) return { secant: 'off', exact: exactText, gap: '', note: '' }
  if (result.kind === 'undefined') return { secant: 'none', exact: exactText, gap: '', note: result.reason }
  return {
    secant: `${fmt(result.slope)} (approximate)`,
    exact: exactText,
    gap: Number.isFinite(exact) ? fmt(Math.abs(result.slope - exact)) : '',
    note: '',
  }
}
