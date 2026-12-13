// share.ts: the Explorer state as a page link. Pure, no DOM, no history calls.
// The link holds maths state only: f, g, the selected x, the view and the toggles (secant step, f'', key
// points, Taylor degree and centre, limit point). Saved experiments use the same text (experiments.ts).
// Encoding: `#explorer?f=x%5E2&x=3`. Decoding never throws; a bad or missing value is simply left out,
// so the Explorer keeps its default for it. Unknown keys are ignored.
import { parseFunction } from '../engine/expression.ts'
import { MIN_HALF, MAX_HALF } from '../graph.ts'
import { MAX_DEGREE } from '../engine/taylor.ts'

export interface ShareState {
  f?: string
  g?: string
  x?: number
  view?: { cx: number; cy: number; half: number }
  secant?: number // the h slider position, 0 to 1; present only when the secant is shown
  second?: boolean // f'' shown
  keys?: boolean // key points shown
  taylor?: { n: number; a: number } // degree and centre; present only when shown
  limit?: number // the point x approaches; present only when the limit mode is on
}

export const MAX_TEXT = 200 // longest f or g accepted
export const X_LIMIT = 100
export const CENTRE_LIMIT = 1000

const num = (v: number) => String(Number(v.toPrecision(8)))

// The part after `#`, for example `explorer?f=x%5E2&x=3`. Only keys of ShareState are written.
export function encodeShare(s: ShareState): string {
  const p = new URLSearchParams()
  if (s.f !== undefined) p.set('f', s.f)
  if (s.g) p.set('g', s.g)
  if (s.x !== undefined && Number.isFinite(s.x)) p.set('x', num(s.x))
  if (s.view) {
    p.set('cx', num(s.view.cx))
    p.set('cy', num(s.view.cy))
    p.set('half', num(s.view.half))
  }
  if (s.secant !== undefined && Number.isFinite(s.secant)) p.set('sec', num(s.secant))
  if (s.second) p.set('d2', '1')
  if (s.keys) p.set('k', '1')
  if (s.taylor) {
    p.set('tn', num(s.taylor.n))
    p.set('ta', num(s.taylor.a))
  }
  if (s.limit !== undefined && Number.isFinite(s.limit)) p.set('la', num(s.limit))
  const text = p.toString()
  return text ? `explorer?${text}` : 'explorer'
}

const finite = (text: string | null): number | null => {
  if (text === null || text.trim() === '') return null
  const v = Number(text)
  return Number.isFinite(v) ? v : null
}

const validFunction = (text: string | null): string | null => {
  if (text === null) return null
  const t = text.trim()
  if (t === '' || t.length > MAX_TEXT) return null
  return parseFunction(t).ok ? t : null
}

// Accepts the whole hash (with or without `#`, with or without `explorer?`). Never throws.
export function decodeShare(hash: string): ShareState {
  try {
    const raw = hash.replace(/^#/, '')
    const query = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : /^[a-z0-9]+=/i.test(raw) ? raw : ''
    const p = new URLSearchParams(query)
    const out: ShareState = {}
    const f = validFunction(p.get('f'))
    if (f !== null) out.f = f
    const g = validFunction(p.get('g'))
    if (g !== null) out.g = g
    const x = finite(p.get('x'))
    if (x !== null) out.x = Math.min(X_LIMIT, Math.max(-X_LIMIT, x))
    const cx = finite(p.get('cx'))
    const cy = finite(p.get('cy'))
    const half = finite(p.get('half'))
    if (cx !== null && cy !== null && half !== null && half >= MIN_HALF && half <= MAX_HALF && Math.abs(cx) <= CENTRE_LIMIT && Math.abs(cy) <= CENTRE_LIMIT) {
      out.view = { cx, cy, half }
    }
    const sec = finite(p.get('sec'))
    if (sec !== null && sec >= 0 && sec <= 1) out.secant = sec
    if (p.get('d2') === '1') out.second = true
    if (p.get('k') === '1') out.keys = true
    const tn = finite(p.get('tn'))
    const ta = finite(p.get('ta'))
    if (tn !== null && ta !== null && Number.isInteger(tn) && tn >= 0 && tn <= MAX_DEGREE && Math.abs(ta) <= X_LIMIT) out.taylor = { n: tn, a: ta }
    const la = finite(p.get('la'))
    if (la !== null && Math.abs(la) <= X_LIMIT) out.limit = la
    return out
  } catch {
    return {}
  }
}

// True when a hash is a link to the Explorer (with or without settings).
export function isExplorerHash(hash: string): boolean {
  const raw = hash.replace(/^#/, '')
  return raw === 'explorer' || raw.startsWith('explorer?') || /^[a-z0-9]+=/i.test(raw)
}

// Calls `write` at most once per `gap` ms (the last request wins). `now` and `setTimer` can be replaced in tests.
export function createThrottle(write: () => void, gap: number, now: () => number = Date.now, setTimer: (fn: () => void, ms: number) => unknown = setTimeout) {
  let last = -Infinity
  let pending = false
  const run = () => {
    pending = false
    last = now()
    write()
  }
  return () => {
    if (pending) return
    const wait = last + gap - now()
    if (wait <= 0) return run()
    pending = true
    setTimer(run, wait)
  }
}
