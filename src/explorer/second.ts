// second.ts: the second derivative f'' for the Explorer. Pure, no DOM.
// f'' is the exact derivative of the exact f' (the same `derivative` function, used twice), never a numerical
// second difference. It is computed once for each f' tree and remembered, so moving the point never
// differentiates anything: it only evaluates f'' at x.
import { derivative, type DerivativeResult } from '../engine/derivative.ts'
import { compile } from '../lab/evaluate.ts'
import type { Node } from '../lab/parse.ts'
import type { ExplorerState } from './state.ts'
import { formatText } from '../engine/notation.ts'

export interface SecondInfo {
  fn: ((x: number) => number) | null
  text: string // f'' in parser notation, '' when there is none
  error: string // why there is none
}

const NONE: SecondInfo = { fn: null, text: '', error: '' }
const cache = new WeakMap<Node, SecondInfo>()
export const stats = { derivations: 0 } // how many times a tree was differentiated here (for tests)

export function secondDerivative(s: Pick<ExplorerState, 'derivativeTree'>, derive: (t: Node) => DerivativeResult = derivative): SecondInfo {
  const tree = s.derivativeTree
  if (!tree) return NONE
  const hit = cache.get(tree)
  if (hit) return hit
  stats.derivations++
  const d = derive(tree)
  let info: SecondInfo
  if (d.ok) {
    const calc = compile(d.tree)
    info = { fn: (x) => calc({ x }), text: d.text, error: '' }
  } else info = { fn: null, text: '', error: d.message }
  cache.set(tree, info)
  return info
}

export const ZERO = 1e-9 // |f''| at or below this counts as 0
const SIDE = 1e-3 // how far each side of x is looked at to see whether f'' changes sign

export interface Bend {
  title: string
  lines: string[]
}

// One explanation for the selected x. It follows the sign of f''(x), and for 0 looks at both sides.
export function explainBend(info: SecondInfo, x: number): Bend {
  if (!info.fn) return { title: 'No second derivative', lines: [info.error || 'The second derivative is not available for this function.'] }
  const v = info.fn(x)
  if (!Number.isFinite(v)) return { title: 'f″ is undefined here', lines: ['The second derivative has no value at this x, so nothing can be said about the bend here.'] }
  if (v > ZERO) return { title: 'Bends up', lines: ['f″ > 0, so the curve bends up here (concave up). The slope is increasing.'] }
  if (v < -ZERO) return { title: 'Bends down', lines: ['f″ < 0, so the curve bends down here (concave down). The slope is decreasing.'] }
  const h = SIDE * Math.max(1, Math.abs(x))
  const left = info.fn(x - h)
  const right = info.fn(x + h)
  const base = 'f″ = 0 here. This does not always mean an inflection point.'
  if (Number.isFinite(left) && Number.isFinite(right)) {
    if (left * right < 0) return { title: 'f″ = 0 and the bend changes', lines: [base, 'Here f″ changes sign, so the curve changes how it bends: this is an inflection point.'] }
    if (left > ZERO && right > ZERO) return { title: 'f″ = 0 but no inflection', lines: [base, 'Here f″ is positive on both sides, so the curve bends up on both sides. For example x^4 at 0.'] }
    if (left < -ZERO && right < -ZERO) return { title: 'f″ = 0 but no inflection', lines: [base, 'Here f″ is negative on both sides, so the curve bends down on both sides.'] }
  }
  return { title: 'f″ = 0', lines: [base, 'Look at f″ on both sides: only a change of sign gives an inflection point.'] }
}

export function secondTitle(info: SecondInfo): string {
  return info.fn ? `f″(x) = ${formatText(info.text).plain}` : '(not available)'
}
