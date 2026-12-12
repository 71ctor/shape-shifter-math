// taylor.ts: the degree n Taylor polynomial of f at x = a, from exact repeated differentiation. Pure, no DOM.
// The coefficients are f^(k)(a) / k!, each derivative taken symbolically with `derivative` and then evaluated.
import type { Node } from '../lab/parse.ts'
import { derivative } from './derivative.ts'
import { compile } from '../lab/evaluate.ts'

export const MAX_DEGREE = 8
const MAX_SIZE = 1000000 // characters of a derivative tree as JSON; beyond this the work is refused (tan(x) above degree 6)

export type TaylorResult =
  | { ok: true; a: number; degree: number; coefficients: number[]; fn: (x: number) => number; text: string }
  | { ok: false; message: string }

const NTH = ['function', 'first derivative', 'second derivative', 'third derivative', 'fourth derivative', 'fifth derivative', 'sixth derivative', 'seventh derivative', 'eighth derivative']
const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹'

export function taylor(tree: Node, a: number, degree: number): TaylorResult {
  if (!Number.isFinite(a)) return { ok: false, message: 'Choose a point for the centre a.' }
  if (!Number.isInteger(degree) || degree < 0 || degree > MAX_DEGREE) return { ok: false, message: `The degree must be a whole number from 0 to ${MAX_DEGREE}.` }
  const coefficients: number[] = []
  let current = tree
  let factorial = 1
  for (let k = 0; k <= degree; k++) {
    if (k > 0) {
      const d = derivative(current)
      if (!d.ok) return { ok: false, message: `No Taylor polynomial: ${d.message}` }
      current = d.tree
      factorial *= k
      if (JSON.stringify(current).length > MAX_SIZE) return { ok: false, message: 'No Taylor polynomial: the derivatives of this function become too long.' }
    }
    const value = compile(current)({ x: a })
    if (!Number.isFinite(value)) return { ok: false, message: `No Taylor polynomial at a = ${fmt(a)}: the ${NTH[k]} is not defined there.` }
    coefficients.push(value / factorial)
  }
  const fn = (x: number) => coefficients.reduceRight((sum, c) => sum * (x - a) + c, 0)
  return { ok: true, a, degree, coefficients, fn, text: polynomialText(coefficients, a) }
}

const fmt = (v: number) => String(Number(v.toPrecision(6))).replace('-', '−')

// p/q with q up to 40320 (8!) when c is that fraction, else null.
export function fraction(c: number): { p: number; q: number } | null {
  for (let q = 1; q <= 40320; q++) {
    const p = Math.round(c * q)
    if (Math.abs(c * q - p) <= 1e-12 * Math.max(1, Math.abs(c * q))) return p === 0 ? null : { p, q }
  }
  return null
}

// For example "1 + x + x²/2 + x³/6" or "x − x³/6". Coefficients that are not simple fractions are decimals.
export function polynomialText(coefficients: number[], a: number): string {
  const base = a === 0 ? 'x' : a > 0 ? `(x − ${fmt(a)})` : `(x + ${fmt(-a)})`
  let text = ''
  coefficients.forEach((c, k) => {
    if (Math.abs(c) < 1e-12) return
    const power = k === 0 ? '' : k === 1 ? base : base + [...String(k)].map((d) => SUPER[Number(d)]).join('')
    const size = Math.abs(c)
    const f = fraction(size)
    let term: string
    if (k === 0) term = f ? (f.q === 1 ? String(f.p) : `${f.p}/${f.q}`) : fmt(size)
    else if (f) term = `${f.p === 1 ? '' : f.p}${power}${f.q === 1 ? '' : `/${f.q}`}`
    else term = `${fmt(size)}·${power}`
    text += text === '' ? (c < 0 ? `−${term}` : term) : c < 0 ? ` − ${term}` : ` + ${term}`
  })
  return text === '' ? '0' : text
}

// |f(x) - T(x)|, or NaN when either has no value.
export function taylorError(f: (x: number) => number, t: (x: number) => number, x: number): number {
  return Math.abs(f(x) - t(x))
}
