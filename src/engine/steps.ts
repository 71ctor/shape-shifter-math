// steps.ts: which derivative rule was used, step by step. Pure maths, no DOM.
// It does not change `derivative`. It walks the same expression tree, names the rule used for each part,
// and builds the part's derivative from its pieces (`assembled`) so a test can check that the pieces
// really add up to the exact derivative `derivative` gives.
import type { Node } from '../lab/parse.ts'
import { derivative, simplify, toText } from './derivative.ts'

export type RuleName =
  | 'Constant rule' | 'Variable rule' | 'Constant multiple rule' | 'Sum rule' | 'Difference rule'
  | 'Power rule' | 'Product rule' | 'Quotient rule' | 'Chain rule' | 'Known derivative'
  | 'Exponential rule' | 'General power rule'

export interface Step {
  rule: RuleName
  applied: string // the part this step is about, in parser notation
  says: string // plain words
  assembled: string // the derivative of that part, built from the rule's pieces
  result: string // the derivative of that part, from `derivative` (the exact answer)
  assembledTree: Node
  resultTree: Node
}

export type StepsResult = { ok: true; steps: Step[]; truncated: boolean } | { ok: false; message: string }

export const MAX_STEPS = 30

const num = (value: number): Node => ({ type: 'num', value })
const bin = (op: '+' | '-' | '*' | '/' | '^', left: Node, right: Node): Node => ({ type: 'bin', op, left, right })
const call = (name: string, ...args: Node[]): Node => ({ type: 'call', name, args })
const neg = (arg: Node): Node => ({ type: 'neg', arg })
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
const isX = (n: Node) => n.type === 'var' && n.name === 'x'

function subst(n: Node, u: Node): Node {
  switch (n.type) {
    case 'var': return n.name === 'x' ? u : n
    case 'neg': return neg(subst(n.arg, u))
    case 'bin': return bin(n.op, subst(n.left, u), subst(n.right, u))
    case 'call': return call(n.name, ...n.args.map((a) => subst(a, u)))
    default: return n
  }
}

class Stop extends Error {}

const D = (n: Node): Node => {
  const r = derivative(n)
  if (!r.ok) throw new Stop(r.message)
  return r.tree
}
const T = (n: Node): string => toText(n)

export function derivationSteps(tree: Node): StepsResult {
  const steps: Step[] = []
  let truncated = false

  function push(rule: RuleName, n: Node, says: string, assembled: Node): void {
    if (steps.length >= MAX_STEPS) { truncated = true; return }
    const resultTree = D(n)
    const a = simplify(assembled)
    steps.push({ rule, applied: T(n), says, assembled: T(a), result: T(resultTree), assembledTree: a, resultTree })
  }

  // Children that are just x are not walked: the parent's step already says their derivative is 1.
  const walk = (n: Node): void => { if (hasX(n) && !isX(n)) go(n); else if (!hasX(n) && steps.length === 0) go(n) }

  function go(n: Node): void {
    if (!hasX(n)) {
      return push('Constant rule', n, `${T(n)} does not change with x, so its derivative is 0.`, num(0))
    }
    switch (n.type) {
      case 'var':
        return push('Variable rule', n, 'The derivative of x is 1.', num(1))
      case 'neg':
        push('Constant multiple rule', n, `${T(n)} is −1 times ${T(n.arg)}. A constant multiplies the derivative: the derivative is −1 times the derivative of ${T(n.arg)}.`, neg(D(n.arg)))
        return walk(n.arg)
      case 'bin': {
        const { op, left: u, right: v } = n
        if (op === '+' || op === '-') {
          push(op === '+' ? 'Sum rule' : 'Difference rule', n, `Take the derivative of each term of ${T(n)} and ${op === '+' ? 'add' : 'subtract'} them. The derivative of ${T(u)} is ${T(D(u))}, and the derivative of ${T(v)} is ${T(D(v))}.`, bin(op, D(u), D(v)))
          walk(u)
          return walk(v)
        }
        if (op === '*') {
          if (!hasX(u) || !hasX(v)) {
            const c = hasX(u) ? v : u
            const f = hasX(u) ? u : v
            push('Constant multiple rule', n, `${T(c)} is a constant, so it stays as a factor: the derivative is ${T(c)} times the derivative of ${T(f)}, which is ${T(D(f))}.`, hasX(u) ? bin('*', D(f), c) : bin('*', c, D(f)))
            return walk(f)
          }
          push('Product rule', n, `${T(n)} is a product. The derivative is (derivative of ${T(u)}) × ${T(v)} + ${T(u)} × (derivative of ${T(v)}). The derivatives are ${T(D(u))} and ${T(D(v))}.`, bin('+', bin('*', D(u), v), bin('*', u, D(v))))
          walk(u)
          return walk(v)
        }
        if (op === '/') {
          if (!hasX(v)) {
            push('Constant multiple rule', n, `Dividing by the constant ${T(v)} divides the derivative: the derivative of ${T(u)} is ${T(D(u))}, so the result is ${T(D(u))} divided by ${T(v)}.`, bin('/', D(u), v))
            return walk(u)
          }
          push('Quotient rule', n, `${T(n)} is a quotient. The derivative is ((derivative of ${T(u)}) × ${T(v)} − ${T(u)} × (derivative of ${T(v)})) divided by ${T(v)}². The derivatives are ${T(D(u))} and ${T(D(v))}.`, bin('/', bin('-', bin('*', D(u), v), bin('*', u, D(v))), bin('^', v, num(2))))
          walk(u)
          return walk(v)
        }
        // op === '^'
        if (!hasX(v)) {
          const outer = bin('*', v, bin('^', u, bin('-', v, num(1))))
          if (isX(u)) {
            return push('Power rule', n, `Power rule: bring the exponent ${T(v)} down in front and lower the exponent by 1, giving ${T(v)}x^(${T(v)} − 1).`, outer)
          }
          push('Chain rule', n, `${T(n)} is a power of an inner part ${T(u)}. The outer derivative is ${T(simplify(outer))}. The inner derivative is ${T(D(u))}. Multiply them.`, bin('*', outer, D(u)))
          return walk(u)
        }
        if (!hasX(u)) {
          const isE = u.type === 'const' && u.name === 'e'
          const outer = isE ? n : bin('*', n, call('ln', u))
          if (isX(v)) return push('Exponential rule', n, isE ? 'The derivative of e^x is e^x.' : `The derivative of ${T(n)} is ${T(n)} × ln(${T(u)}).`, outer)
          push('Chain rule', n, `${T(n)} is an exponential of an inner part ${T(v)}. The outer derivative is ${T(simplify(outer))}. The inner derivative is ${T(D(v))}. Multiply them.`, bin('*', outer, D(v)))
          return walk(v)
        }
        push('General power rule', n, `Both the base and the exponent of ${T(n)} contain x. Use u^v × (v′ ln u + v u′ / u) with u = ${T(u)} and v = ${T(v)}.`, bin('*', n, bin('+', bin('*', D(v), call('ln', u)), bin('/', bin('*', v, D(u)), u))))
        walk(u)
        return walk(v)
      }
      case 'call': {
        const u = n.args[0]
        if (n.args.length !== 1) throw new Stop(`The derivative of ${n.name} is not supported yet.`)
        const outer = subst(D(call(n.name, X)), u)
        if (isX(u)) return push('Known derivative', n, `The derivative of ${T(n)} is ${T(simplify(outer))}.`, outer)
        push('Chain rule', n, `${T(n)} is ${n.name} of an inner part ${T(u)}. The outer derivative is ${T(simplify(outer))}. The inner derivative is ${T(D(u))}. Multiply them: ${T(simplify(bin('*', outer, D(u))))}.`, bin('*', outer, D(u)))
        return walk(u)
      }
      default:
        throw new Stop('This function could not be differentiated.')
    }
  }

  try {
    go(tree)
    return { ok: true, steps, truncated }
  } catch (e) {
    return { ok: false, message: e instanceof Stop ? e.message : 'The steps could not be worked out for this function.' }
  }
}
