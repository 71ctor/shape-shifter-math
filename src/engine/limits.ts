// limits.ts: numerical estimates of the limit of f at x = a, from each side. Pure maths, no DOM.
// Nothing here is a proof or a symbolic limit: f is sampled at a - h and a + h for h = 0.1 down to 0.000001
// and the numbers are judged. Every result is therefore worded with "about".

export type Fn = (x: number) => number

export const STEPS = [0.1, 0.01, 0.001, 0.0001, 0.00001, 0.000001] as const // scaled by max(1, |a|)
export const TABLE_STEPS = 4 // how many of them the table shows
export const SETTLE = 0.01 // the last two values must differ by less than this (relative to max(1, |value|))
export const AGREE = 0.001 // the two sides (and f(a)) are the same within this (relative to max(1, |value|))
export const GROWTH_RATIO = 3 // as in the tangent engine: 3 times bigger at a smaller step ...
export const GROWTH_MIN = 100 // ... and already above 100, means "grows without bound"

export type Side =
  | { kind: 'finite'; value: number }
  | { kind: 'infinite'; sign: 1 | -1 }
  | { kind: 'no-values' } // f has no value on this side
  | { kind: 'unsettled' } // the values do not settle down

export function sideLimit(f: Fn, a: number, dir: 1 | -1): Side {
  const s = Math.max(1, Math.abs(a))
  const ys = STEPS.map((h) => f(a + dir * h * s))
  const last = ys.slice(-3)
  if (last.every((y) => Number.isNaN(y))) return { kind: 'no-values' }
  if (last.some((y) => Number.isNaN(y))) return { kind: 'unsettled' }
  const [p, q, r] = last
  if (!Number.isFinite(r)) return { kind: 'infinite', sign: r > 0 ? 1 : -1 }
  if (Math.abs(r) > GROWTH_MIN && Math.abs(r) >= GROWTH_RATIO * Math.abs(q) && Math.abs(q) >= GROWTH_RATIO * Math.abs(p) && Math.sign(q) === Math.sign(r)) {
    return { kind: 'infinite', sign: r > 0 ? 1 : -1 }
  }
  const d1 = q - p
  const d2 = r - q
  const scale = Math.max(1, Math.abs(r))
  if (Math.abs(d2) > SETTLE * scale || Math.abs(d2) > Math.abs(d1) + 1e-6 * scale) return { kind: 'unsettled' }
  // When the differences shrink steadily, estimate where they end up (Aitken's method). This gets sqrt(x) at 0 right.
  let value = r
  const ratio = d1 === 0 ? 0 : d2 / d1
  if (ratio > 0 && ratio < 0.9) value = r + (d2 * ratio) / (1 - ratio)
  return { kind: 'finite', value: Math.abs(value) < 1e-9 ? 0 : value }
}

export type LimitStatus = 'continuous' | 'hole' | 'differs' | 'jump' | 'infinite' | 'one-sided' | 'unsettled'

export interface LimitResult {
  status: LimitStatus
  left: Side
  right: Side
  value: number | null // the estimate of the limit, when both sides agree
  fa: number // f(a), NaN when undefined
}

const close = (a: number, b: number) => Math.abs(a - b) <= AGREE * Math.max(1, Math.abs(a), Math.abs(b))

export function limitAt(f: Fn, a: number): LimitResult {
  const left = sideLimit(f, a, -1)
  const right = sideLimit(f, a, 1)
  const raw = f(a)
  const fa = Number.isFinite(raw) ? raw : NaN
  const out = (status: LimitStatus, value: number | null = null): LimitResult => ({ status, left, right, value, fa })
  if (left.kind === 'infinite' || right.kind === 'infinite') return out('infinite')
  if (left.kind === 'unsettled' || right.kind === 'unsettled') return out('unsettled')
  if (left.kind === 'finite' && right.kind === 'finite') {
    if (!close(left.value, right.value)) return out('jump')
    const value = (left.value + right.value) / 2
    if (Number.isNaN(fa)) return out('hole', value)
    return out(close(fa, value) ? 'continuous' : 'differs', value)
  }
  return out('one-sided')
}

export const about = (v: number) => String(Number(v.toPrecision(4))).replace('-', '−')

export function describeSide(side: Side): string {
  switch (side.kind) {
    case 'finite': return `about ${about(side.value)}`
    case 'infinite': return side.sign > 0 ? 'grows without bound towards plus infinity' : 'grows without bound towards minus infinity'
    case 'no-values': return 'f has no values here'
    case 'unsettled': return 'does not settle on a number'
  }
}

// The sentences shown to the learner. All of them are numerical estimates.
export function describeLimit(r: LimitResult, a: number): string[] {
  const at = about(a)
  const lines = [`Numerical estimate. From the left: ${describeSide(r.left)}. From the right: ${describeSide(r.right)}.`]
  const fa = Number.isNaN(r.fa) ? `f(${at}) is undefined.` : `f(${at}) is ${about(r.fa)}.`
  switch (r.status) {
    case 'continuous': lines.push(`The limit at x = ${at} is about ${about(r.value!)}, the same as f(${at}), so f looks continuous here.`); break
    case 'hole': lines.push(`Both sides agree, so the limit is about ${about(r.value!)}. ${fa} There is a hole in the graph.`); break
    case 'differs': lines.push(`Both sides agree, so the limit is about ${about(r.value!)}, but ${fa} So f is not continuous here.`); break
    case 'jump': lines.push(`The two sides disagree, so there is no limit: the graph jumps. ${fa}`); break
    case 'infinite': lines.push(`The values grow without bound, so there is no finite limit. ${fa}`); break
    case 'one-sided': lines.push(`Only one side has values near x = ${at}. ${fa}`); break
    case 'unsettled': lines.push(`The values do not settle, so no limit can be estimated. ${fa}`); break
  }
  return lines
}

export interface LimitRow {
  h: number
  leftX: number
  leftY: number
  rightX: number
  rightY: number
}

export function limitTable(f: Fn, a: number): LimitRow[] {
  const s = Math.max(1, Math.abs(a))
  return STEPS.slice(0, TABLE_STEPS).map((h) => ({ h, leftX: a - h * s, leftY: f(a - h * s), rightX: a + h * s, rightY: f(a + h * s) }))
}
