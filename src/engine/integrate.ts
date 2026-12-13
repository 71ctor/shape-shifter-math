// integrate.ts: Riemann sums, and exact integrals only where a simple antiderivative is known.
// Pure maths, no DOM. A sum is always an approximation. An exact value is returned only when it comes
// from an antiderivative F, as F(b) - F(a). Nothing is guessed: if no antiderivative is known, there is none.
import type { Node } from '../lab/parse.ts'
import { simplify, toText } from './derivative.ts'
import { compile } from '../lab/evaluate.ts'
import { findPole } from './poles.ts'

export type Rule = 'left' | 'right' | 'midpoint'

export interface Rect {
  x0: number
  x1: number
  height: number // f at the sample point of this rectangle; negative below the axis
}

export type SumResult =
  | { ok: true; sum: number; rects: Rect[]; width: number }
  | { ok: false; message: string }

export const MAX_N = 1000

// Sum of f(sample) * width over n equal rectangles on [a, b].
export function riemannSum(f: (x: number) => number, a: number, b: number, n: number, rule: Rule): SumResult {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return { ok: false, message: 'The bounds must be numbers.' }
  if (!(a < b)) return { ok: false, message: 'The lower bound a must be smaller than the upper bound b.' }
  if (!Number.isInteger(n) || n < 1 || n > MAX_N) return { ok: false, message: `The number of rectangles must be a whole number from 1 to ${MAX_N}.` }
  const pole = findPole(f, a, b)
  if (pole !== null) {
    return { ok: false, message: `f has a pole near x = ${Number(pole.toPrecision(4))}, so this area is not a finite number.` }
  }
  const width = (b - a) / n
  const rects: Rect[] = []
  let sum = 0
  for (let i = 0; i < n; i++) {
    const x0 = a + i * width
    const x1 = i === n - 1 ? b : a + (i + 1) * width
    const at = rule === 'left' ? x0 : rule === 'right' ? x1 : (x0 + x1) / 2
    const height = f(at)
    if (!Number.isFinite(height)) {
      return { ok: false, message: `f is not defined at x = ${Number(at.toPrecision(6))}, inside [a, b], so the sum cannot be found.` }
    }
    rects.push({ x0, x1, height })
    sum += height * width
  }
  return { ok: true, sum, rects, width }
}

// ---------------------------------------------------------------------------
// Antiderivatives for simple cases: polynomials, and sin, cos, exp of a linear argument.

const num = (value: number): Node => ({ type: 'num', value })
const bin = (op: '+' | '-' | '*' | '/' | '^', left: Node, right: Node): Node => ({ type: 'bin', op, left, right })
const X: Node = { type: 'var', name: 'x' }

function hasX(n: Node): boolean {
  switch (n.type) {
    case 'var': return n.name === 'x'
    case 'neg': return hasX(n.arg)
    case 'bin': return hasX(n.left) || hasX(n.right)
    case 'call': return n.args.some(hasX)
    default: return false
  }
}

// A tree without x as a number, or null.
function constant(n: Node): number | null {
  if (hasX(n)) return null
  const v = compile(n)({})
  return Number.isFinite(v) ? v : null
}

// Polynomial coefficients [c0, c1, ...] of a tree, or null when it is not a polynomial in x.
function poly(n: Node): number[] | null {
  const c = constant(n)
  if (c !== null) return [c]
  switch (n.type) {
    case 'var': return n.name === 'x' ? [0, 1] : null
    case 'neg': return poly(n.arg)?.map((v) => -v) ?? null
    case 'bin': {
      if (n.op === '^') {
        const e = constant(n.right)
        const base = poly(n.left)
        if (e === null || base === null || !Number.isInteger(e) || e < 0 || e > 20) return null
        let out = [1]
        for (let i = 0; i < e; i++) out = mul(out, base)
        return out
      }
      const l = poly(n.left)
      const r = poly(n.right)
      if (l === null || r === null) return null
      if (n.op === '+') return add(l, r)
      if (n.op === '-') return add(l, r.map((v) => -v))
      if (n.op === '*') return mul(l, r)
      if (r.length === 1 && r[0] !== 0) return l.map((v) => v / r[0])
      return null
    }
    default: return null
  }
}
const add = (a: number[], b: number[]) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] ?? 0) + (b[i] ?? 0))
function mul(a: number[], b: number[]): number[] {
  const out = new Array(a.length + b.length - 1).fill(0)
  a.forEach((x, i) => b.forEach((y, j) => { out[i + j] += x * y }))
  return out
}

// p and q when the tree is p x + q, else null. Checked by calculation at four points.
function linear(n: Node): { p: number; q: number } | null {
  if (!hasX(n)) return null
  const g = compile(n)
  const at = (x: number) => g({ x })
  const q = at(0)
  const p = at(1) - q
  if (![p, q].every(Number.isFinite) || p === 0) return null
  for (const x of [2, -3, 0.5]) if (Math.abs(at(x) - (p * x + q)) > 1e-9 * Math.max(1, Math.abs(at(x)))) return null
  return { p, q }
}

function anti(n: Node): Node | null {
  const coeffs = poly(n)
  if (coeffs !== null) {
    let out: Node | null = null
    coeffs.forEach((c, i) => {
      if (c === 0) return
      const power: Node = i === 0 ? X : bin('^', X, num(i + 1))
      const term: Node = bin('/', bin('*', num(c), power), num(i + 1))
      out = out === null ? term : bin('+', out, term)
    })
    return out ?? num(0)
  }
  switch (n.type) {
    case 'neg': {
      const a = anti(n.arg)
      return a && { type: 'neg', arg: a }
    }
    case 'bin': {
      if (n.op === '+' || n.op === '-') {
        const l = anti(n.left)
        const r = anti(n.right)
        return l && r && bin(n.op, l, r)
      }
      if (n.op === '*' && !hasX(n.left)) {
        const r = anti(n.right)
        return r && bin('*', n.left, r)
      }
      if (n.op === '*' && !hasX(n.right)) {
        const l = anti(n.left)
        return l && bin('*', l, n.right)
      }
      if (n.op === '/' && !hasX(n.left)) {
        // c / (p x + q) has the antiderivative c ln(p x + q) / p. ln of a negative gives NaN, so
        // exactIntegral returns null on a range where p x + q is not positive.
        const lin = linear(n.right)
        if (!lin) return null
        const ln: Node = { type: 'call', name: 'ln', args: [n.right] }
        const top = bin('*', n.left, ln)
        return lin.p === 1 ? top : bin('/', top, num(lin.p))
      }
      if (n.op === '/' && !hasX(n.right)) {
        const l = anti(n.left)
        return l && bin('/', l, n.right)
      }
      return null
    }
    case 'call': {
      if (n.args.length !== 1 || !['sin', 'cos', 'exp'].includes(n.name)) return null
      const lin = linear(n.args[0])
      if (!lin) return null
      const u = n.args[0]
      const inner: Node = n.name === 'sin' ? { type: 'neg', arg: { type: 'call', name: 'cos', args: [u] } }
        : n.name === 'cos' ? { type: 'call', name: 'sin', args: [u] }
        : { type: 'call', name: 'exp', args: [u] }
      return lin.p === 1 ? inner : bin('/', inner, num(lin.p))
    }
    default: return null
  }
}

export type AntiResult = { ok: true; tree: Node; text: string } | { ok: false }

// An antiderivative F with F' = f, written without the constant C.
export function antiderivative(tree: Node): AntiResult {
  try {
    const f = anti(tree)
    if (f === null) return { ok: false }
    const tidy = simplify(f)
    return { ok: true, tree: tidy, text: toText(tidy) }
  } catch {
    return { ok: false }
  }
}

// The exact value of the integral on [a, b] as F(b) - F(a), or null when F is unknown, or F
// is not defined on [a, b] (checked at both ends and the middle).
export function exactIntegral(tree: Node, a: number, b: number): number | null {
  const F = antiderivative(tree)
  if (!F.ok) return null
  const g = compile(F.tree)
  const at = (x: number) => g({ x })
  if (![a, (a + b) / 2, b].every((x) => Number.isFinite(at(x)))) return null
  const value = at(b) - at(a)
  return Number.isFinite(value) ? value : null
}
