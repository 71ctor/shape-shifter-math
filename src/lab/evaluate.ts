// evaluate.ts: turns a parsed formula tree into a function that calculates it.
// The tree is walked once, into plain closures, so drawing a curve does not
// re-read the formula for every point. Nothing here runs text as code.
import type { Node } from './parse.ts'

export type Scope = Record<string, number>
export type UserFns = Record<string, (x: number) => number>
type Calc = (scope: Scope) => number

const ONE_ARG: Record<string, (v: number) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs,
  ln: Math.log, log: Math.log10, exp: Math.exp,
  floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign,
}
const MANY_ARGS: Record<string, (...v: number[]) => number> = { min: Math.min, max: Math.max }

// An unknown letter, or a value outside a function's domain, gives NaN, which
// the graph treats as a gap.
// fns: functions defined in other rows. They are looked up when the formula is
// calculated, so rows may be defined in any order.
export function compile(node: Node, fns: UserFns = {}): Calc {
  const again = (n: Node) => compile(n, fns)
  switch (node.type) {
    case 'num': {
      const value = node.value
      return () => value
    }
    case 'const': {
      const value = node.name === 'pi' ? Math.PI : Math.E
      return () => value
    }
    case 'var': {
      const name = node.name
      return (scope) => (name in scope ? scope[name] : NaN)
    }
    case 'neg': {
      const arg = again(node.arg)
      return (scope) => -arg(scope)
    }
    case 'bin': {
      if (node.op === '^') {
        const root = oddRoot(node.right)
        if (root) return realPower(again(node.left), root.p, root.q)
      }
      return binary(node.op, again(node.left), again(node.right))
    }
    case 'call': {
      const args = node.args.map(again)
      const name = node.name
      const many = MANY_ARGS[name]
      if (many) return (s) => many(...args.map((arg) => arg(s)))
      const one = ONE_ARG[name]
      const arg = args[0]
      if (one) return (s) => one(arg(s))
      return (s) => {
        const user = fns[name]
        return user ? user(arg(s)) : NaN
      }
    }
  }
}

// An exponent written as a fraction of whole numbers p/q with q odd, from 3 to 15, such as 1/3, -2/3 or 5/7.
// It is read from the tree (a divide of two whole numbers), never guessed from a float. Then a negative
// base has a real answer: the real q-th root, to the power p. Even q (such as 1/2) stays NaN.
export const MAX_ROOT = 15
export function oddRoot(node: Node): { p: number; q: number } | null {
  const whole = (n: Node): number | null => {
    if (n.type === 'num' && Number.isInteger(n.value)) return n.value
    if (n.type === 'neg') { const v = whole(n.arg); return v === null ? null : -v }
    return null
  }
  let sign = 1
  let n = node
  while (n.type === 'neg') { sign = -sign; n = n.arg }
  if (n.type !== 'bin' || n.op !== '/') return null
  const top = whole(n.left)
  const bottom = whole(n.right)
  if (top === null || bottom === null || bottom === 0) return null
  let p = sign * top
  let q = bottom
  if (q < 0) { q = -q; p = -p }
  const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b))
  const g = gcd(p, q) || 1
  p /= g
  q /= g
  if (q < 3 || q > MAX_ROOT || q % 2 === 0) return null
  return { p, q }
}

function realPower(base: Calc, p: number, q: number): Calc {
  const exponent = p / q
  const oddP = Math.abs(p) % 2 === 1
  return (s) => {
    const b = base(s)
    if (b >= 0 || !Number.isFinite(b)) return Math.pow(b, exponent)
    const magnitude = Math.pow(-b, exponent) // |b|^(p/q), a real number
    return oddP ? -magnitude : magnitude
  }
}

function binary(op: '+' | '-' | '*' | '/' | '^', a: Calc, b: Calc): Calc {
  switch (op) {
    case '+': return (s) => a(s) + b(s)
    case '-': return (s) => a(s) - b(s)
    case '*': return (s) => a(s) * b(s)
    case '/': return (s) => a(s) / b(s)
    case '^': return (s) => Math.pow(a(s), b(s))
  }
}

// The letters a formula uses (x, a, k, theta…), not counting pi and e.
export function freeVariables(node: Node, found: Set<string> = new Set()): Set<string> {
  switch (node.type) {
    case 'var': found.add(node.name); break
    case 'neg': freeVariables(node.arg, found); break
    case 'bin': freeVariables(node.left, found); freeVariables(node.right, found); break
    case 'call': node.args.forEach((arg) => freeVariables(arg, found)); break
  }
  return found
}
