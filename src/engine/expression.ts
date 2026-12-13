// expression.ts: turns what the learner typed into a function of x, or one clear message.
// It reuses the Graph Lab parser (src/lab/parse.ts) and evaluator (src/lab/evaluate.ts).
// The text is never run as code: it is read into a tree and the tree is calculated.
import { parseRow, type Node } from '../lab/parse.ts'
import { compile, freeVariables } from '../lab/evaluate.ts'

export type ParseFunctionResult =
  | { ok: true; tree: Node; fn: (x: number) => number }
  | { ok: false; message: string }

const isVar = (n: Node, name: string) => n.type === 'var' && n.name === name

// True for the left side "f(x)" or "y".
function isFunctionHead(n: Node): boolean {
  if (isVar(n, 'y')) return true
  return n.type === 'call' && n.name === 'f' && n.args.length === 1 && isVar(n.args[0], 'x')
}

export function parseFunction(text: string): ParseFunctionResult {
  try {
    if (text.trim() === '') return { ok: false, message: 'Type a function of x, for example x^2.' }
    const parsed = parseRow(text, new Set(['f']))
    if (!parsed.ok) return { ok: false, message: parsed.error }
    const { left, op, right } = parsed.relation
    let tree: Node = left
    if (op !== null) {
      if (op === '=' && right !== null && isFunctionHead(left)) tree = right
      else return { ok: false, message: 'Write the function on its own, for example x^2, or start with f(x) = or y =.' }
    }
    for (const name of freeVariables(tree)) {
      if (name !== 'x') {
        return { ok: false, message: `Unknown name ${name}. Use x as the variable.` }
      }
    }
    // f may only appear as the prefix, not inside the formula.
    if (JSON.stringify(tree).includes('"name":"f","args"')) {
      return { ok: false, message: 'Unknown name f. Use x as the variable.' }
    }
    const calc = compile(tree)
    return { ok: true, tree, fn: (x: number) => calc({ x }) }
  } catch {
    return { ok: false, message: 'That formula could not be read. Check the brackets and symbols.' }
  }
}
