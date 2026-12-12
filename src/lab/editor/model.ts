// model.ts: the maths editor's formula tree, and conversion to and from the
// plain text the rest of Graph Lab uses (parser, sliders, key points, saving).
//
// A formula is a box of items. Some items hold boxes of their own:
//   frac  num / den        pow  ^exp (raises what comes before it)
//   sqrt  √body            abs  |body|
// A cursor is a path to a box, [itemIndex, slot, itemIndex, slot, …], plus a
// position in that box. Slots: frac num 0 and den 1; pow, sqrt and abs 0.
import { parseRow, BUILTINS, type Node } from '../parse.ts'

export type Item =
  | { kind: 'char'; ch: string }
  | { kind: 'frac'; num: Box; den: Box }
  | { kind: 'pow'; exp: Box }
  | { kind: 'sqrt'; body: Box }
  | { kind: 'abs'; body: Box }
export interface Box {
  items: Item[]
}
export interface Cursor {
  path: number[]
  index: number
}
export interface EditorState {
  root: Box
  cursor: Cursor
  anchor: Cursor | null // where a selection started, or null
}

export const emptyState = (): EditorState => ({ root: { items: [] }, cursor: { path: [], index: 0 }, anchor: null })

// The boxes inside an item, in reading order (frac: num then den).
export function childBoxes(item: Item): Box[] {
  switch (item.kind) {
    case 'frac': return [item.num, item.den]
    case 'pow': return [item.exp]
    case 'sqrt':
    case 'abs': return [item.body]
    default: return []
  }
}

export function boxAt(root: Box, path: number[]): Box {
  let box = root
  for (let i = 0; i < path.length; i += 2) box = childBoxes(box.items[path[i]])[path[i + 1]]
  return box
}

// ---------------------------------------------------------------------------
// Tree to text

// Letter runs the parser reads as names, so joining pieces must not create them.
const NAMES = [...BUILTINS, 'pi', 'theta']
const DIGIT = /[0-9.]/

// True if putting `a` straight before `b` would change what they mean:
// digits running together (1 and 2 → 12) or letters forming a name (a and sin → asin).
function mergesWith(a: string, b: string): boolean {
  if (!a || !b) return false
  if (DIGIT.test(a[a.length - 1]) && DIGIT.test(b[0])) return true
  const tail = /[a-z]*$/.exec(a)![0]
  const head = /^[a-z]*/.exec(b)![0]
  if (!tail || !head) return false
  const joined = tail + head
  return NAMES.some((n) => {
    for (let at = joined.indexOf(n); at >= 0; at = joined.indexOf(n, at + 1)) {
      if (at < tail.length && at + n.length > tail.length) return true // the name crosses the join
    }
    return false
  })
}

// A box in brackets unless it is one number or one letter.
function wrap(box: Box): string {
  const s = toText(box)
  return /^[0-9.]+$/.test(s) || /^[a-zπθ]$/.test(s) ? s : `(${s})`
}

function itemText(item: Item, next: Item | undefined, before: string): string {
  switch (item.kind) {
    case 'char': return item.ch
    case 'frac': {
      // 3x/2 reads as (3x)/2, so a number times letters needs no brackets on top,
      // unless the text before it would join on (a3x/2, 2·3x/2).
      const top = toText(item.num)
      const bare = /^[0-9.]+[a-zπθ]+$/.test(top) && !/[0-9a-zπθ.)]$/.test(before)
      const s = `${bare ? top : wrap(item.num)}/${wrap(item.den)}`
      return next?.kind === 'pow' ? `(${s})` : s // (a/b)^c, not a/b^c
    }
    case 'pow': return `^${wrap(item.exp)}`
    case 'sqrt': return `sqrt(${toText(item.body)})`
    case 'abs': return `|${toText(item.body)}|`
  }
}

export function toText(box: Box): string {
  let out = ''
  box.items.forEach((item, i) => {
    const piece = itemText(item, box.items[i + 1], out)
    const prev = box.items[i - 1]
    // Typed characters are joined as typed; next to a box, add × where pieces would merge.
    const besideBox = item.kind !== 'char' || (prev !== undefined && prev.kind !== 'char')
    out += besideBox && mergesWith(out, piece) ? `*${piece}` : piece
  })
  return out
}

// ---------------------------------------------------------------------------
// Text to tree (through the parser, so the tree always means what the calculator reads)

const chars = (s: string): Item[] => [...s].map((ch) => ({ kind: 'char', ch }))

// How tightly a node binds: higher needs fewer brackets around it.
function level(n: Node): number {
  if (n.type === 'bin') return n.op === '+' || n.op === '-' ? 1 : n.op === '*' ? 2 : n.op === '/' ? 5 : 4
  if (n.type === 'neg') return 3
  return 5
}

const paren = (items: Item[]): Item[] => [...chars('('), ...items, ...chars(')')]

function emit(n: Node): Item[] {
  switch (n.type) {
    case 'num': return chars(String(n.value))
    case 'var': return chars(n.name === 'theta' ? 'θ' : n.name)
    case 'const': return chars(n.name === 'pi' ? 'π' : 'e')
    case 'neg': {
      const arg = emit(n.arg)
      return [...chars('-'), ...(level(n.arg) < 3 ? paren(arg) : arg)]
    }
    case 'call': {
      if (n.name === 'abs') return [{ kind: 'abs', body: { items: emit(n.args[0]) } }]
      if (n.name === 'sqrt') return [{ kind: 'sqrt', body: { items: emit(n.args[0]) } }]
      const args = n.args.flatMap((a, i) => (i ? [...chars(','), ...emit(a)] : emit(a)))
      return [...chars(n.name), ...paren(args)]
    }
    case 'bin': {
      if (n.op === '/') return [{ kind: 'frac', num: { items: emit(n.left) }, den: { items: emit(n.right) } }]
      if (n.op === '^') {
        const base = emit(n.left)
        return [...(level(n.left) < 5 ? paren(base) : base), { kind: 'pow', exp: { items: emit(n.right) } }]
      }
      const left = emit(n.left)
      let right = emit(n.right)
      if (n.op === '*') {
        const l = level(n.left) < 2 ? paren(left) : left
        right = level(n.right) < 3 || n.right.type === 'neg' ? paren(right) : right
        const join = mergesWith(toText({ items: l }), toText({ items: right })) ? chars('·') : []
        return [...l, ...join, ...right]
      }
      // + and −: a − (b + c) keeps its brackets
      const r = n.op === '-' && level(n.right) <= 1 ? paren(right) : right
      return [...left, ...chars(n.op), ...r]
    }
  }
}

export function fromText(text: string): Box {
  const parsed = parseRow(text)
  if (!parsed.ok) return { items: chars(text) } // keep half-typed text exactly as it is
  const { left, op, right } = parsed.relation
  return { items: op && right ? [...emit(left), ...chars(op), ...emit(right)] : emit(left) }
}
