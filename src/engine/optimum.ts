// optimum.ts: the largest or smallest value of f on a < x < b, found where f' changes sign. Pure, no DOM.
// The ends of the domain are checked too: when f near an end beats every turning point, there is no best
// value at a turning point and the result is null.
import { keyPoints, type Fn } from './keypoints.ts'

export interface Optimum {
  x: number
  value: number
}

export function optimum(f: Fn, fp: Fn, a: number, b: number, goal: 'max' | 'min'): Optimum | null {
  const better = (p: number, q: number) => (goal === 'max' ? p > q : p < q)
  const kind = goal === 'max' ? 'maximum' : 'minimum'
  let best: Optimum | null = null
  for (const p of keyPoints(f, fp, null, a, b)) {
    if (p.kind === kind && (!best || better(p.y, best.value))) best = { x: p.x, value: p.y }
  }
  if (!best) return null
  const inside = (b - a) * 1e-6
  for (const end of [a + inside, b - inside]) {
    const y = f(end)
    if (Number.isFinite(y) && better(y, best.value)) return null
  }
  return best
}
