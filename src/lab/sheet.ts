// sheet.ts: reads all Graph Lab rows together, because rows can depend on
// each other:
//   a = 3          a constant (no slider for a)
//   g(x) = x^2     a function, plotted, and usable in other rows as g(...)
//   y = a·g(x)+k   a curve; k has no definition, so it gets a slider
// Definitions may come in any order. One that uses itself (directly or
// through others) is an error, never an endless loop.
import { normalize, parseRow, type Node } from './parse.ts'
import { compile, freeVariables, type Scope, type UserFns } from './evaluate.ts'

export interface Slider {
  value: number
  min: number
  max: number
}
export type SheetRow =
  | { kind: 'empty' }
  | { kind: 'explicit'; fn: (x: number) => number }
  | { kind: 'constant'; name: string; value: number }
  | { kind: 'error'; message: string }
export interface Sheet {
  rows: Map<string, SheetRow>
  sliderLetters: string[] // letters that need a slider, in order of first use
  sliderHost: Map<string, string> // letter -> id of the first row that uses it
}

export const DEFAULT_SLIDER: Slider = { value: 1, min: -10, max: 10 }

const NOT_YET = 'This kind of graph is not supported yet.'
const RESERVED = new Set(['x', 'y', 't', 'r', 'e', 'theta'])
const FUNC_DEF = /^\s*([a-z])\s*\(\s*x\s*\)\s*=(.*)$/

type Info =
  | { id: string; kind: 'empty' }
  | { id: string; kind: 'error'; message: string }
  | { id: string; kind: 'plot'; expr: Node }
  | { id: string; kind: 'const' | 'func'; name: string; expr: Node }

const isVar = (n: Node | null, name: string) => n?.type === 'var' && n.name === name
const uses = (n: Node, name: string) => freeVariables(n).has(name)

// The user functions a formula calls.
function calls(node: Node, fns: ReadonlySet<string>, found = new Set<string>()): Set<string> {
  if (node.type === 'call') {
    if (fns.has(node.name)) found.add(node.name)
    node.args.forEach((a) => calls(a, fns, found))
  } else if (node.type === 'neg') calls(node.arg, fns, found)
  else if (node.type === 'bin') {
    calls(node.left, fns, found)
    calls(node.right, fns, found)
  }
  return found
}

function reservedMessage(letter: string): string {
  return letter === 't'
    ? 't is only used in curves like (cos(t), sin(t))'
    : 'r and θ are only used in polar curves like r = 1 + cos(θ)'
}

// Step 1: what each row is, on its own.
function readRow(id: string, text: string, fnNames: ReadonlySet<string>): Info {
  if (text.trim() === '') return { id, kind: 'empty' }
  const def = FUNC_DEF.exec(normalize(text))
  if (def && fnNames.has(def[1])) {
    const body = parseRow(def[2], fnNames)
    if (!body.ok) return { id, kind: 'error', message: body.error }
    if (body.relation.op !== null || uses(body.relation.left, 'y')) return { id, kind: 'error', message: NOT_YET }
    return { id, kind: 'func', name: def[1], expr: body.relation.left }
  }
  const parsed = parseRow(text, fnNames)
  if (!parsed.ok) return { id, kind: 'error', message: parsed.error }
  const { left, op, right } = parsed.relation
  if (op === '=' && right && left.type === 'var' && !RESERVED.has(left.name) && !uses(right, 'x') && !uses(right, 'y')) {
    return { id, kind: 'const', name: left.name, expr: right }
  }
  let expr: Node | null = null
  if (op === null) expr = left
  else if (op === '=' && right) {
    if (isVar(left, 'y') && !uses(right, 'y')) expr = right
    else if (isVar(right, 'y') && !uses(left, 'y')) expr = left
  }
  if (!expr || uses(expr, 'y')) return { id, kind: 'error', message: NOT_YET }
  return { id, kind: 'plot', expr }
}

export function analyzeSheet(rows: { id: string; text: string }[], sliders: Record<string, Slider>): Sheet {
  // Function names first, so g(x+1) reads as a call everywhere.
  const fnNames = new Set<string>()
  for (const row of rows) {
    const def = FUNC_DEF.exec(normalize(row.text))
    if (def && !RESERVED.has(def[1])) fnNames.add(def[1])
  }
  const infos = rows.map((r) => readRow(r.id, r.text, fnNames))

  // Definitions by name. A second definition of the same name is an error.
  const defs = new Map<string, Extract<Info, { kind: 'const' | 'func' }>>()
  for (const [i, info] of infos.entries()) {
    if (info.kind !== 'const' && info.kind !== 'func') continue
    if (defs.has(info.name)) infos[i] = { id: info.id, kind: 'error', message: `${info.name} is defined twice` }
    else defs.set(info.name, info)
  }

  // Cycles: a definition that reaches itself through the definitions it uses.
  const depsOf = (expr: Node) =>
    [...freeVariables(expr), ...calls(expr, fnNames)].filter((n) => defs.has(n) && n !== 'x')
  const inCycle = new Set<string>()
  for (const name of defs.keys()) {
    const seen = new Set<string>()
    const stack = [...depsOf(defs.get(name)!.expr)]
    while (stack.length) {
      const n = stack.pop()!
      if (n === name) {
        inCycle.add(name)
        break
      }
      if (seen.has(n)) continue
      seen.add(n)
      stack.push(...depsOf(defs.get(n)!.expr))
    }
  }

  // Letters that need a slider: used somewhere, not defined, not reserved.
  const sliderLetters: string[] = []
  const sliderHost = new Map<string, string>()
  const result = new Map<string, SheetRow>()
  for (const info of infos) {
    if (info.kind === 'empty') continue
    if (info.kind === 'error') continue
    const letters = [...freeVariables(info.expr)].filter((n) => !(info.kind === 'func' && n === 'x'))
    const reserved = letters.find((n) => n !== 'x' && RESERVED.has(n))
    if (reserved) {
      result.set(info.id, { kind: 'error', message: reservedMessage(reserved) })
      continue
    }
    for (const n of letters) {
      if (n === 'x' || defs.has(n) || sliderHost.has(n)) continue
      sliderLetters.push(n)
      sliderHost.set(n, info.id)
    }
  }

  // Values: sliders first, then constants in an order where each one's inputs come first.
  const scope: Scope = {}
  for (const n of sliderLetters) scope[n] = sliders[n]?.value ?? DEFAULT_SLIDER.value
  const fns: UserFns = {}
  for (const [name, def] of defs) {
    if (def.kind !== 'func' || inCycle.has(name)) continue
    const calc = compile(def.expr, fns)
    const s: Scope = Object.create(scope)
    fns[name] = (x) => {
      s.x = x
      return calc(s)
    }
  }
  const done = new Set<string>()
  const constValue = (name: string): number => {
    if (done.has(name)) return scope[name]
    done.add(name)
    const def = defs.get(name)!
    for (const dep of depsOf(def.expr)) if (defs.get(dep)?.kind === 'const' && !inCycle.has(dep)) constValue(dep)
    scope[name] = inCycle.has(name) ? NaN : compile(def.expr, fns)(scope)
    return scope[name]
  }
  for (const [name, def] of defs) if (def.kind === 'const') constValue(name)

  // Results, in row order.
  for (const info of infos) {
    if (result.has(info.id)) continue
    if (info.kind === 'empty') result.set(info.id, { kind: 'empty' })
    else if (info.kind === 'error') result.set(info.id, { kind: 'error', message: info.message })
    else if ((info.kind === 'const' || info.kind === 'func') && inCycle.has(info.name)) {
      result.set(info.id, { kind: 'error', message: `${info.name} uses itself` })
    } else if (info.kind === 'const') {
      result.set(info.id, { kind: 'constant', name: info.name, value: scope[info.name] })
    } else if (info.kind === 'func') {
      result.set(info.id, { kind: 'explicit', fn: fns[info.name] })
    } else {
      const calc = compile(info.expr, fns)
      const s: Scope = Object.create(scope)
      result.set(info.id, {
        kind: 'explicit',
        fn: (x) => {
          s.x = x
          return calc(s)
        },
      })
    }
  }
  return { rows: result, sliderLetters, sliderHost }
}
