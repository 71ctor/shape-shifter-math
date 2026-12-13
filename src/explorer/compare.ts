// compare.ts: the optional second function g(x) of the Explorer. Pure, no DOM.
// g has its own small store, separate from f's store, so changing g never re-derives f, and
// moving the point never re-derives f or g (only values at x are evaluated).
import { parseFunction, type ParseFunctionResult } from '../engine/expression.ts'
import { derivative, type DerivativeResult } from '../engine/derivative.ts'
import { compile } from '../lab/evaluate.ts'
import type { Node } from '../lab/parse.ts'

export interface CompareState {
  text: string // the last valid g, '' when there is none (g is hidden)
  error: string // message for the latest invalid text, '' otherwise
  fn: ((x: number) => number) | null
  derivativeFn: ((x: number) => number) | null
  derivativeText: string
  derivativeError: string // set when g is valid but cannot be differentiated
}

export interface CompareStore {
  getState(): CompareState
  setExpression(text: string): void // '' hides g; invalid text keeps the last valid g and sets the error
  subscribe(listener: (s: CompareState) => void): () => void
}

export interface CompareDeps {
  parse: (text: string) => ParseFunctionResult
  derive: (tree: Node) => DerivativeResult
}

const EMPTY: CompareState = { text: '', error: '', fn: null, derivativeFn: null, derivativeText: '', derivativeError: '' }

export function createCompare(deps: Partial<CompareDeps> = {}): CompareStore {
  const parse = deps.parse ?? parseFunction
  const derive = deps.derive ?? derivative
  let state: CompareState = EMPTY
  const listeners = new Set<(s: CompareState) => void>()
  const commit = (next: CompareState) => {
    state = next
    for (const l of listeners) l(state)
  }
  return {
    getState: () => state,
    setExpression(text) {
      if (text.trim() === '') return commit(EMPTY)
      const parsed = parse(text)
      if (!parsed.ok) return commit({ ...state, error: parsed.message })
      const d = derive(parsed.tree)
      let derivativeFn: ((x: number) => number) | null = null
      if (d.ok) {
        const calc = compile(d.tree)
        derivativeFn = (x) => calc({ x })
      }
      commit({ text: text.trim(), error: '', fn: parsed.fn, derivativeFn, derivativeText: d.ok ? d.text : '', derivativeError: d.ok ? '' : d.message })
    },
    subscribe(l) {
      listeners.add(l)
      return () => listeners.delete(l)
    },
  }
}

export interface CompareValues {
  gx: number // g(x), NaN when undefined
  gSlope: number // g'(x), NaN when there is none
}

// Only evaluates at x. Nothing is parsed or differentiated here.
export function compareAt(s: CompareState, x: number): CompareValues {
  if (!s.fn) return { gx: NaN, gSlope: NaN }
  return { gx: s.fn(x), gSlope: s.derivativeFn ? s.derivativeFn(x) : NaN }
}

const EQUAL = 1e-9 // slopes closer than this (relative to max(1, size)) count as the same

// One sentence that compares the two slopes at the selected x. It follows the sign and size of f' - g'.
export function compareSentence(fSlope: number, gSlope: number): string {
  if (!Number.isFinite(fSlope) && !Number.isFinite(gSlope)) return 'Neither f nor g has a slope here, so they cannot be compared.'
  if (!Number.isFinite(fSlope)) return 'f has no slope here, so the slopes cannot be compared.'
  if (!Number.isFinite(gSlope)) return 'g has no slope here, so the slopes cannot be compared.'
  const diff = fSlope - gSlope
  if (Math.abs(diff) <= EQUAL * Math.max(1, Math.abs(fSlope), Math.abs(gSlope))) return 'f and g have the same slope here.'
  const word = (m: number) => (m > 0 ? 'rising' : m < 0 ? 'falling' : 'flat')
  if (fSlope > 0 && gSlope > 0) return diff > 0 ? 'f is rising faster than g here.' : 'g is rising faster than f here.'
  if (fSlope < 0 && gSlope < 0) return diff < 0 ? 'f is falling faster than g here.' : 'g is falling faster than f here.'
  return `f is ${word(fSlope)} while g is ${word(gSlope)} here.`
}
