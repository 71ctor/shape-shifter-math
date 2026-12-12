// classify.ts: decides what kind of row a formula is, and gives back what is
// needed to draw it. Stage 1 draws explicit curves of x only:
//   x^2        y = x^2        x^2 = y        f(x) = x^2
// Everything else gets a clear message instead of a crash.
import { parseRow, type Node } from './parse.ts'
import { compile, freeVariables } from './evaluate.ts'

export type Row =
  | { kind: 'empty' }
  | { kind: 'explicit'; fn: (x: number) => number }
  | { kind: 'error'; message: string; position?: number }

const NOT_YET = 'This kind of graph is not supported yet.'

const isVar = (n: Node | null, name: string): boolean => n?.type === 'var' && n.name === name
const uses = (n: Node, name: string): boolean => freeVariables(n).has(name)

// f(x) is read by the parser as f·(x): a letter (not x or y) times x.
function isFunctionName(n: Node): boolean {
  return n.type === 'bin' && n.op === '*' && n.left.type === 'var' && !['x', 'y'].includes(n.left.name) && isVar(n.right, 'x')
}

export function classifyRow(text: string): Row {
  if (text.trim() === '') return { kind: 'empty' }
  const parsed = parseRow(text)
  if (!parsed.ok) return { kind: 'error', message: parsed.error, position: parsed.position }
  const { left, op, right } = parsed.relation

  // Find the expression in x that the row draws.
  let expr: Node | null = null
  if (op === null) expr = left
  else if (op === '=' && right) {
    if ((isVar(left, 'y') || isFunctionName(left)) && !uses(right, 'y')) expr = right
    else if (isVar(right, 'y') && !uses(left, 'y')) expr = left
  }
  if (!expr || uses(expr, 'y')) return { kind: 'error', message: NOT_YET }

  // Letters other than x become sliders in a later stage.
  const other = [...freeVariables(expr)].filter((v) => v !== 'x').sort()[0]
  if (other) return { kind: 'error', message: `${other} is not supported yet. For now, use only x.` }

  const calc = compile(expr)
  return { kind: 'explicit', fn: (x) => calc({ x }) }
}
