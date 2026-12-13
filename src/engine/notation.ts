// notation.ts: an expression tree as readable maths. Pure, no DOM.
// Two forms come out together: `html` (superscripts as <sup>, everything else escaped) and `plain`
// (a text for screen readers and labels, with superscript characters for whole number powers).
// Brackets follow the tree, so the meaning never changes: -x^2 is −x², and (-x)^2 is (−x)².
import type { Node } from '../lab/parse.ts'
import { parseRow } from '../lab/parse.ts'

export interface Notation {
  html: string
  plain: string
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

const SUPER: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '−': '⁻' }

const lit = (s: string): Notation => ({ html: escapeHtml(s), plain: s })
const join = (...parts: Array<Notation | string>): Notation => {
  const all = parts.map((p) => (typeof p === 'string' ? lit(p) : p))
  return { html: all.map((p) => p.html).join(''), plain: all.map((p) => p.plain).join('') }
}

function numText(v: number): string {
  if (Number.isInteger(v)) return String(v).replace('-', '−')
  const t = String(Number(v.toPrecision(12)))
  return (t.includes('e') ? v.toFixed(12).replace(/0+$/, '') : t).replace('-', '−')
}

// How tightly a node holds together: 1 sum, 2 product or quotient, 3 minus sign, 4 power, 5 atom.
function prec(n: Node): number {
  switch (n.type) {
    case 'bin': return n.op === '+' || n.op === '-' ? 1 : n.op === '^' ? 4 : 2
    case 'neg': return 3
    case 'num': return n.value < 0 ? 3 : 5
    default: return 5
  }
}
const isMinus = (n: Node) => n.type === 'neg' || (n.type === 'num' && n.value < 0)
const wrap = (n: Node, needed: boolean): Notation => (needed ? join('(', render(n), ')') : render(n))

// True when "3x", "2π", "2sin(x)" or "3(x + 1)" reads clearly without a times sign.
function implied(l: Node, r: Node): boolean {
  if (l.type !== 'num' || l.value < 0) return false
  if (r.type === 'bin' && (r.op === '+' || r.op === '-')) return true // shown in brackets
  let first: Node = r
  while (first.type === 'bin' && first.op === '^') first = first.left
  return first.type === 'var' || first.type === 'const' || first.type === 'call'
}

function wholeExponent(n: Node): string | null {
  if (n.type === 'num' && Number.isInteger(n.value)) return numText(n.value)
  if (n.type === 'neg' && n.arg.type === 'num' && Number.isInteger(n.arg.value) && n.arg.value >= 0) return `−${numText(n.arg.value)}`
  return null
}

function power(base: Node, exponent: Node): Notation {
  const b = wrap(base, prec(base) < 5)
  const e = render(exponent)
  const whole = wholeExponent(exponent)
  const plainExp = whole !== null ? [...whole].map((c) => SUPER[c]).join('') : /^[\w.π]+$/u.test(e.plain) ? `^${e.plain}` : `^(${e.plain})`
  return { html: `${b.html}<sup>${e.html}</sup>`, plain: b.plain + plainExp }
}

function render(n: Node): Notation {
  switch (n.type) {
    case 'num': return lit(numText(n.value))
    case 'var': return lit(n.name === 'theta' ? 'θ' : n.name)
    case 'const': return lit(n.name === 'pi' ? 'π' : 'e')
    case 'neg': return join('−', wrap(n.arg, prec(n.arg) < 2 || isMinus(n.arg)))
    case 'call': {
      const inside = join(...n.args.flatMap((a, i) => (i === 0 ? [render(a)] : [', ', render(a)])))
      if (n.name === 'sqrt') return join('√(', inside, ')')
      if (n.name === 'abs') return join('|', inside, '|')
      return join(n.name, '(', inside, ')')
    }
    case 'bin': {
      const { op, left: l, right: r } = n
      if (op === '^') return power(l, r)
      if (op === '+' || op === '-') return join(render(l), op === '+' ? ' + ' : ' − ', wrap(r, prec(r) < 2 || isMinus(r)))
      if (op === '/') return join(wrap(l, prec(l) < 2), '/', wrap(r, prec(r) <= 3))
      const left = wrap(l, prec(l) < 2)
      const right = wrap(r, prec(r) < 2 || isMinus(r) || (r.type === 'bin' && r.op === '/'))
      return join(left, implied(l, r) ? '' : '·', right)
    }
  }
}

export function formatTree(tree: Node): Notation {
  return render(tree)
}

// The same for typed text such as "3*x^2-2*x+1", "f(x) = x^2" or "y = 6x - 9". The left side of an equals
// sign is kept as written. Text that does not parse is shown escaped, never as HTML.
export function formatText(text: string): Notation {
  const m = /^\s*((?:[a-z]\(x\)|y)\s*=)\s*(.*)$/s.exec(text)
  const head = m ? `${m[1].replace(/\s*=$/, '')} = ` : ''
  const body = m ? m[2] : text
  const parsed = parseRow(body)
  if (!parsed.ok || parsed.relation.op !== null) return lit(text)
  return join(head, render(parsed.relation.left))
}
