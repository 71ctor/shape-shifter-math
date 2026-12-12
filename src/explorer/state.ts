// state.ts: the one place where the Explorer's maths state lives. Plain TypeScript, no DOM.
// Rules:
//  - A new expression recomputes the parse, the derivative and every point value.
//  - Moving the selected point recomputes only f(x), f'(x) and the tangent.
//  - Invalid text keeps the last valid state and stores the error message.
import { parseFunction as defaultParse, type ParseFunctionResult } from '../engine/expression.ts'
import { derivative as defaultDerivative, type DerivativeResult } from '../engine/derivative.ts'
import { tangentAt as defaultTangent, type TangentResult } from '../engine/tangent.ts'
import { compile } from '../lab/evaluate.ts'
import type { Node } from '../lab/parse.ts'

export interface ViewRange {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
}

export interface DisplaySettings {
  showTangent: boolean
  showDerivative: boolean
}

export interface ExplorerState {
  expression: string // the text of the last valid function
  error: string // message for the latest invalid text, '' when the last text was valid
  tree: Node | null
  fn: ((x: number) => number) | null
  derivativeTree: Node | null
  derivativeText: string
  derivativeError: string // set when f is valid but cannot be differentiated
  derivativeFn: ((x: number) => number) | null
  view: ViewRange
  selectedX: number
  y: number // f(selectedX), NaN when undefined
  slope: number // f'(selectedX), NaN when undefined
  tangent: TangentResult | null
  settings: DisplaySettings
}

export interface Deps {
  parse: (text: string) => ParseFunctionResult
  derive: (tree: Node) => DerivativeResult
  tangent: typeof defaultTangent
}

export const DEFAULT_VIEW_RANGE: ViewRange = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 }
export const DEFAULT_SELECTED_X = 1

export interface ExplorerStore {
  getState(): ExplorerState
  setExpression(text: string): void
  setSelectedX(x: number): void
  setView(view: ViewRange): void
  setSettings(settings: Partial<DisplaySettings>): void
  subscribe(listener: (state: ExplorerState) => void): () => void
}

export function createExplorerState(
  initial = 'x^2',
  deps: Partial<Deps> = {},
): ExplorerStore {
  const parse = deps.parse ?? defaultParse
  const derive = deps.derive ?? defaultDerivative
  const tangent = deps.tangent ?? defaultTangent

  let state: ExplorerState = {
    expression: '',
    error: '',
    tree: null,
    fn: null,
    derivativeTree: null,
    derivativeText: '',
    derivativeError: '',
    derivativeFn: null,
    view: { ...DEFAULT_VIEW_RANGE },
    selectedX: DEFAULT_SELECTED_X,
    y: NaN,
    slope: NaN,
    tangent: null,
    settings: { showTangent: true, showDerivative: true },
  }
  const listeners = new Set<(s: ExplorerState) => void>()
  const commit = (next: ExplorerState) => {
    state = next
    for (const l of listeners) l(state)
  }

  // Only the values that depend on the selected point.
  function pointValues(s: ExplorerState, x: number): Pick<ExplorerState, 'selectedX' | 'y' | 'slope' | 'tangent'> {
    if (!s.fn) return { selectedX: x, y: NaN, slope: NaN, tangent: null }
    const y = s.fn(x)
    if (!s.derivativeFn) {
      return {
        selectedX: x,
        y,
        slope: NaN,
        tangent: { kind: 'undefined', reason: s.derivativeError || 'The derivative is not available for this function.' },
      }
    }
    return { selectedX: x, y, slope: s.derivativeFn(x), tangent: tangent(s.fn, s.derivativeFn, x) }
  }

  const store: ExplorerStore = {
    getState: () => state,
    setExpression(text) {
      const parsed = parse(text)
      if (!parsed.ok) {
        commit({ ...state, error: parsed.message })
        return
      }
      const d = derive(parsed.tree)
      let derivativeFn: ((x: number) => number) | null = null
      if (d.ok) {
        const calc = compile(d.tree)
        derivativeFn = (x) => calc({ x })
      }
      const base: ExplorerState = {
        ...state,
        expression: text.trim(),
        error: '',
        tree: parsed.tree,
        fn: parsed.fn,
        derivativeTree: d.ok ? d.tree : null,
        derivativeText: d.ok ? d.text : '',
        derivativeError: d.ok ? '' : d.message,
        derivativeFn,
      }
      commit({ ...base, ...pointValues(base, state.selectedX) })
    },
    setSelectedX(x) {
      if (!Number.isFinite(x)) return
      commit({ ...state, ...pointValues(state, x) })
    },
    setView(view) {
      if (!(view.xMax > view.xMin) || !(view.yMax > view.yMin)) return
      commit({ ...state, view: { ...view } })
    },
    setSettings(settings) {
      commit({ ...state, settings: { ...state.settings, ...settings } })
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  store.setExpression(initial)
  return store
}
