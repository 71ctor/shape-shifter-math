// readout.ts: pure helpers that turn the Explorer state into text and draw instructions.
// No DOM and no canvas code, so everything here is unit tested.
import type { ExplorerState } from './state.ts'
import { formatText, formatTree, escapeHtml, type Notation } from '../engine/notation.ts'
import { formatNumber, explainSlope, type Explanation, type Level } from '../engine/explain.ts'

const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻',
}

// Parser text to reading notation: x^2 becomes x², pi becomes π, a minus sign becomes −.
// Only plain number exponents are converted; anything else keeps the ^ form.
export function toNotation(text: string): string {
  return text
    .replace(/\^(-?\d+)(?![\d.])/g, (_, digits: string) => [...digits].map((c) => SUPERSCRIPT[c]).join(''))
    .replace(/\*/g, '·')
    .replace(/\bpi\b/g, 'π')
    .replace(/\bsqrt\(/g, '√(')
    .replace(/-/g, '−')
}

export interface Readout {
  x: string
  fx: string
  slope: string
  tangent: string // the tangent equation, or '' when there is none
  note: string // why there is no tangent, or ''
}

const num = (v: number) => (Number.isFinite(v) ? formatNumber(v) : 'undefined')

export function readout(s: ExplorerState): Readout {
  const t = s.tangent
  const hasTangent = t?.kind === 'tangent'
  return {
    x: num(s.selectedX),
    fx: num(s.y),
    slope: hasTangent ? num(t.slope) : 'undefined',
    tangent: hasTangent ? formatText(t.line.text).plain : '',
    note: t && t.kind !== 'tangent' ? t.reason : '',
  }
}

// Text for screen readers, one for each canvas.
export function describeTop(s: ExplorerState): string {
  const r = readout(s)
  const head = `Graph of f(x) = ${s.expression}.`
  if (s.tangent?.kind === 'tangent') {
    return `${head} At x = ${r.x}, f(x) = ${r.fx}. The tangent line is ${s.tangent.line.text}, with slope ${r.slope}.`
  }
  return `${head} At x = ${r.x}, f(x) = ${r.fx}. No tangent line is drawn. ${r.note}`
}

export function describeBottom(s: ExplorerState): string {
  if (!s.derivativeFn) return `No graph of the derivative. ${s.derivativeError}`
  const r = readout(s)
  const head = `Graph of the derivative f'(x) = ${s.derivativeText}.`
  return s.tangent?.kind === 'tangent'
    ? `${head} The marker is at x = ${r.x}, f'(x) = ${r.slope}, the slope of the tangent above.`
    : `${head} There is no marker at x = ${r.x}, because there is no slope there.`
}

// What to draw. The view turns it into colours and canvas calls.
export interface DrawSpec {
  top: {
    curve: (x: number) => number
    tangent: ((x: number) => number) | null
    tangentLine: { slope: number; intercept: number } | null
    point: { x: number; y: number; hollow: boolean }
  }
  bottom: {
    curve: ((x: number) => number) | null
    marker: { x: number; y: number } | null
  }
}

export function drawSpec(s: ExplorerState): DrawSpec {
  const t = s.tangent
  const line = t?.kind === 'tangent' ? t.line : null
  return {
    top: {
      curve: s.fn ?? (() => NaN),
      // A tangent is drawn only when tangentAt says there is one.
      tangent: line ? (x) => line.slope * x + line.intercept : null,
      tangentLine: line ? { slope: line.slope, intercept: line.intercept } : null,
      // Where f has no value the point is a hollow ring on the x axis.
      point: Number.isFinite(s.y) ? { x: s.selectedX, y: s.y, hollow: false } : { x: s.selectedX, y: 0, hollow: true },
    },
    bottom: {
      curve: s.derivativeFn,
      marker: t?.kind === 'tangent' ? { x: s.selectedX, y: t.slope } : null,
    },
  }
}

// Everything the Explorer shows as text for one state, in one place, so it can be tested without a DOM.
export interface ViewModel {
  functionTitle: string // f(x) = x²
  derivativeTitle: string // f′(x) = 2x, in reading notation
  derivativePlain: string // f'(x) = 2x, plain text for copying
  readout: Readout
  explanation: Explanation | null
  topLabel: string
  bottomLabel: string
}

// f without its name, from the parsed tree (the typed text may start with "f(x) =").
export function functionNotation(s: ExplorerState): Notation {
  return s.tree ? formatTree(s.tree) : formatText(s.expression)
}

// Maths as HTML for the eye and as plain text for screen readers. Both parts are escaped.
export function mathsHtml(lead: string, n: Notation): string {
  return `<span aria-hidden="true">${escapeHtml(lead)}${n.html}</span><span class="sr-only">${escapeHtml(lead + n.plain)}</span>`
}

export function viewModel(s: ExplorerState, level: Level): ViewModel {
  return {
    functionTitle: `f(x) = ${functionNotation(s).plain}`,
    derivativeTitle: s.derivativeFn && s.derivativeTree ? `f′(x) = ${formatTree(s.derivativeTree).plain}` : '(not available)',
    derivativePlain: s.derivativeFn ? `f'(x) = ${s.derivativeText}` : s.derivativeError,
    readout: readout(s),
    explanation: s.tangent ? explainSlope(s.tangent, level) : null,
    topLabel: describeTop(s),
    bottomLabel: describeBottom(s),
  }
}
