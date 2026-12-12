// derivative.ts: exact symbolic derivative on the expression tree (no numerical fallback).
// Pure maths, no DOM. The text it returns uses the notation the parser reads, so it parses back.
import type { Node } from '../lab/parse.ts'

export type DerivativeResult = { ok: true; tree: Node; text: string } | { ok: false; message: string }

class Unsupported extends Error {}

const num = (value: number): Node => ({ type: 'num', value })
const bin = (op: '+' | '-' | '*' | '/' | '^', left: Node, right: Node): Node => ({ type: 'bin', op, left, right })
const call = (name: string, ...args: Node[]): Node => ({ type: 'call', name, args })
const neg = (arg: Node): Node => ({ type: 'neg', arg })

function hasX(n: Node): boolean {
  switch (n.type) {
    case 'var': return n.name === 'x'
    case 'neg': return hasX(n.arg)
    case 'bin': return hasX(n.left) || hasX(n.right)
    case 'call': return n.args.some(hasX)
    default: return false
  }
}

// ---------------------------------------------------------------------------
// Differentiation rules (the result is untidy; simplify() cleans it up)

function d(n: Node): Node {
  if (!hasX(n)) return num(0)
  switch (n.type) {
    case 'var': return num(1)
    case 'neg': return neg(d(n.arg))
    case 'bin': {
      const { op, left: u, right: v } = n
      switch (op) {
        case '+': case '-': return bin(op, d(u), d(v))
        case '*': return bin('+', bin('*', d(u), v), bin('*', u, d(v)))
        case '/':
          if (!hasX(v)) return bin('/', d(u), v)
          return bin('/', bin('-', bin('*', d(u), v), bin('*', u, d(v))), bin('^', v, num(2)))
        case '^':
          // Constant exponent: n u^(n-1) u'
          if (!hasX(v)) return bin('*', bin('*', v, bin('^', u, bin('-', v, num(1)))), d(u))
          // Constant base: a^v ln(a) v'
          if (!hasX(u)) {
            const isE = u.type === 'const' && u.name === 'e'
            return isE ? bin('*', n, d(v)) : bin('*', bin('*', n, call('ln', u)), d(v))
          }
          // General: u^v (v' ln u + v u'/u)
          return bin('*', n, bin('+', bin('*', d(v), call('ln', u)), bin('/', bin('*', v, d(u)), u)))
      }
      break
    }
    case 'call': {
      if (n.args.length !== 1) throw new Unsupported(n.name)
      const u = n.args[0]
      const du = d(u)
      switch (n.name) {
        case 'sin': return bin('*', call('cos', u), du)
        case 'cos': return bin('*', neg(call('sin', u)), du)
        case 'tan': return bin('/', du, bin('^', call('cos', u), num(2)))
        case 'exp': return bin('*', n, du)
        case 'ln': return bin('/', du, u)
        case 'log': return bin('/', du, bin('*', u, call('ln', num(10))))
        case 'sqrt': return bin('/', du, bin('*', num(2), n))
        case 'cbrt': return bin('/', du, bin('*', num(3), bin('^', n, num(2))))
        // abs is not differentiable at 0, so u/abs(u) (undefined there) is used instead of sign(u).
        case 'abs': return bin('*', du, bin('/', u, n))
        case 'asin': return bin('/', du, call('sqrt', bin('-', num(1), bin('^', u, num(2)))))
        case 'acos': return neg(bin('/', du, call('sqrt', bin('-', num(1), bin('^', u, num(2))))))
        case 'atan': return bin('/', du, bin('+', num(1), bin('^', u, num(2))))
      }
      throw new Unsupported(n.name)
    }
  }
  throw new Unsupported('this expression')
}

// ---------------------------------------------------------------------------
// Simplifier: folds whole number fractions, removes 0 and 1, collects products.

interface Q { n: number; d: number }
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b))
const safe = (v: number) => Number.isSafeInteger(v)

function makeQ(n: number, dn: number): Q | null {
  if (dn === 0 || !safe(n) || !safe(dn)) return null
  const g = gcd(n, dn) || 1
  const s = dn < 0 ? -1 : 1
  return { n: (s * n) / g, d: (s * dn) / g }
}

// The exact fraction a node stands for, or null when it is not a plain whole number fraction.
function rat(n: Node): Q | null {
  switch (n.type) {
    case 'num': return Number.isInteger(n.value) ? makeQ(n.value, 1) : null
    case 'neg': { const a = rat(n.arg); return a && makeQ(-a.n, a.d) }
    case 'bin': {
      const a = rat(n.left)
      const b = rat(n.right)
      if (!a || !b) return null
      switch (n.op) {
        case '+': return makeQ(a.n * b.d + b.n * a.d, a.d * b.d)
        case '-': return makeQ(a.n * b.d - b.n * a.d, a.d * b.d)
        case '*': return makeQ(a.n * b.n, a.d * b.d)
        case '/': return b.n === 0 ? null : makeQ(a.n * b.d, a.d * b.n)
        case '^': {
          if (b.d !== 1 || Math.abs(b.n) > 64) return null
          if (a.n === 0 && b.n <= 0) return null
          const e = Math.abs(b.n)
          const top = a.n ** e
          const bottom = a.d ** e
          return b.n >= 0 ? makeQ(top, bottom) : makeQ(bottom, top)
        }
      }
    }
  }
  return null
}

const lit = (v: number): Node => (v < 0 ? neg(num(-v)) : num(v))
function fromQ(q: Q): Node {
  if (q.d === 1) return lit(q.n)
  const frac = bin('/', num(Math.abs(q.n)), num(q.d))
  return q.n < 0 ? neg(frac) : frac
}
const key = (n: Node) => JSON.stringify(n)
const isNum = (n: Node, v: number) => { const q = rat(n); return q !== null && q.n === v * q.d }

function negate(a: Node): Node {
  if (a.type === 'neg') return a.arg
  const q = rat(a)
  if (q) return fromQ({ n: -q.n, d: q.d })
  if (a.type === 'bin' && a.op === '-') return bin('-', a.right, a.left)
  return neg(a)
}

function add(l: Node, r: Node): Node {
  const ql = rat(l)
  const qr = rat(r)
  if (ql && qr) { const q = makeQ(ql.n * qr.d + qr.n * ql.d, ql.d * qr.d); if (q) return fromQ(q) }
  if (isNum(l, 0)) return r
  if (isNum(r, 0)) return l
  if (r.type === 'neg') return sub(l, r.arg)
  if (l.type === 'neg') return sub(r, l.arg)
  return bin('+', l, r)
}

function sub(l: Node, r: Node): Node {
  const ql = rat(l)
  const qr = rat(r)
  if (ql && qr) { const q = makeQ(ql.n * qr.d - qr.n * ql.d, ql.d * qr.d); if (q) return fromQ(q) }
  if (isNum(r, 0)) return l
  if (isNum(l, 0)) return negate(r)
  if (r.type === 'neg') return add(l, r.arg)
  if (key(l) === key(r)) return num(0)
  return bin('-', l, r)
}

// Splits a product into a fraction coefficient and the other factors.
function factorsOf(n: Node, out: { c: Q; sign: number; items: Node[] }): void {
  if (n.type === 'neg') { out.sign = -out.sign; factorsOf(n.arg, out); return }
  if (n.type === 'bin' && n.op === '*') { factorsOf(n.left, out); factorsOf(n.right, out); return }
  const q = rat(n)
  if (q) { out.c = makeQ(out.c.n * q.n, out.c.d * q.d) ?? out.c; return }
  out.items.push(n)
}

const hasCall = (n: Node): boolean =>
  n.type === 'call' || (n.type === 'neg' && hasCall(n.arg)) || (n.type === 'bin' && (hasCall(n.left) || hasCall(n.right)))

function mul(l: Node, r: Node): Node {
  const acc = { c: { n: 1, d: 1 } as Q, sign: 1, items: [] as Node[] }
  factorsOf(l, acc)
  factorsOf(r, acc)
  if (acc.c.n === 0) return num(0)
  // Repeated factors become powers: x * x = x^2.
  const counts = new Map<string, { node: Node; count: number }>()
  for (const item of acc.items) {
    const k = key(item)
    const hit = counts.get(k)
    if (hit) hit.count++
    else counts.set(k, { node: item, count: 1 })
  }
  let items = [...counts.values()].map((e) => (e.count > 1 ? bin('^', e.node, num(e.count)) : e.node))
  // Plain factors (x, x^2) first, then function calls: 2x * exp(-x^2).
  items = [...items.filter((i) => !hasCall(i)), ...items.filter(hasCall)]
  let sign = acc.sign * (acc.c.n < 0 ? -1 : 1)
  const coef: Q = { n: Math.abs(acc.c.n), d: acc.c.d }
  const parts: Node[] = []
  if (coef.n !== coef.d || items.length === 0) parts.push(fromQ(coef))
  parts.push(...items)
  let result = parts.reduce((a, b) => bin('*', a, b))
  if (items.length === 0) { result = fromQ({ n: sign * coef.n, d: coef.d }); sign = 1 }
  return sign < 0 ? neg(result) : result
}

function div(l: Node, r: Node): Node {
  const qr = rat(r)
  if (qr && qr.n !== 0) {
    if (qr.n === qr.d) return l
    return mul(l, fromQ({ n: qr.d, d: qr.n }))
  }
  if (l.type === 'neg') return negate(div(l.arg, r))
  if (r.type === 'neg') return negate(div(l, r.arg))
  if (key(l) === key(r)) return bin('/', l, r) // x/x is not 1 at x = 0, so it stays
  return bin('/', l, r)
}

function pow(l: Node, r: Node): Node {
  const ql = rat(l)
  const qr = rat(r)
  if (ql && qr) { const q = rat(bin('^', l, r)); if (q) return fromQ(q) }
  if (isNum(r, 1)) return l
  if (isNum(r, 0) && !isNum(l, 0)) return num(1)
  if (isNum(l, 1)) return num(1)
  return bin('^', l, r)
}

export function simplify(n: Node): Node {
  switch (n.type) {
    case 'neg': return negate(simplify(n.arg))
    case 'call': return { type: 'call', name: n.name, args: n.args.map(simplify) }
    case 'bin': {
      const l = simplify(n.left)
      const r = simplify(n.right)
      switch (n.op) {
        case '+': return add(l, r)
        case '-': return sub(l, r)
        case '*': return mul(l, r)
        case '/': return div(l, r)
        case '^': return pow(l, r)
      }
    }
  }
  return n
}

// ---------------------------------------------------------------------------
// Text, in the notation the parser reads. Precedence: sum 1, product 2, minus 3, power 4, atom 5.

function numText(v: number): string {
  if (Number.isInteger(v)) return String(v)
  const t = String(Number(v.toPrecision(12)))
  return t.includes('e') ? v.toFixed(12).replace(/0+$/, '') : t
}

function prec(n: Node): number {
  switch (n.type) {
    case 'bin': return n.op === '+' || n.op === '-' ? 1 : n.op === '^' ? 4 : 2
    case 'neg': return 3
    case 'num': return n.value < 0 ? 3 : 5
    default: return 5
  }
}

const paren = (n: Node, min: number): string => (prec(n) < min ? `(${text(n)})` : text(n))

// 2x, 3sin(x), 5x^2: a whole number followed by a letter or function is written without a sign.
function glue(l: Node, r: Node): boolean {
  if (l.type !== 'num' || l.value < 0) return false
  let first: Node = r
  while (first.type === 'bin' && first.op === '^') first = first.left
  return first.type === 'var' || first.type === 'call'
}

function text(n: Node): string {
  switch (n.type) {
    case 'num': return numText(n.value)
    case 'var': return n.name
    case 'const': return n.name
    case 'neg': return `-${paren(n.arg, 2)}`
    case 'call': return `${n.name}(${n.args.map(text).join(', ')})`
    case 'bin': {
      switch (n.op) {
        case '+': return `${paren(n.left, 1)} + ${paren(n.right, 2)}`
        case '-': return `${paren(n.left, 1)} - ${paren(n.right, 2)}`
        case '*': return glue(n.left, n.right) ? `${text(n.left)}${paren(n.right, 4)}` : `${paren(n.left, 2)} * ${paren(n.right, 4)}`
        case '/': return `${paren(n.left, 2)}/${paren(n.right, 4)}`
        case '^': return `${paren(n.left, 5)}^${paren(n.right, 4)}`
      }
    }
  }
  return ''
}

export function toText(n: Node): string {
  return text(n)
}

// The exact derivative of f(x) with respect to x.
export function derivative(tree: Node): DerivativeResult {
  try {
    const result = simplify(d(tree))
    return { ok: true, tree: result, text: toText(result) }
  } catch (e) {
    if (e instanceof Unsupported) {
      return { ok: false, message: `The derivative of ${e.message} is not supported yet.` }
    }
    return { ok: false, message: 'This function could not be differentiated.' }
  }
}
