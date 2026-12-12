// commands.ts: every editing action of the maths editor, as a pure function
// (old state in, new state out). Typing builds the structure like Desmos:
//   /     the operand before the cursor becomes a numerator
//   ^     opens an exponent       sqrt  opens a root
//   |     opens absolute value    (     adds a matching )
// Backspace steps into a box rather than deleting it whole, and at the start
// of a box takes the box apart, so nothing is lost by accident.
import { childBoxes, boxAt, type Box, type Cursor, type EditorState, type Item } from './model.ts'

const clone = (s: EditorState): EditorState => structuredClone(s)
const char = (ch: string): Item => ({ kind: 'char', ch })
const isChar = (item: Item | undefined, test: RegExp | string): boolean =>
  item?.kind === 'char' && (typeof test === 'string' ? item.ch === test : test.test(item.ch))
const sameBox = (a: Cursor, b: Cursor) => a.path.length === b.path.length && a.path.every((v, i) => v === b.path[i])

// The selected range in the cursor's box, or null.
function selection(s: EditorState): { from: number; to: number } | null {
  const a = s.anchor
  if (!a || !sameBox(a, s.cursor) || a.index === s.cursor.index) return null
  return { from: Math.min(a.index, s.cursor.index), to: Math.max(a.index, s.cursor.index) }
}

// Removes the selected items and returns them (the state is changed in place).
function takeSelection(s: EditorState): Item[] {
  const sel = selection(s)
  s.anchor = null
  if (!sel) return []
  const items = boxAt(s.root, s.cursor.path).items.splice(sel.from, sel.to - sel.from)
  s.cursor.index = sel.from
  return items
}

// Puts an item at the cursor; if it holds boxes, moves the cursor into `slot` (at the end).
function place(s: EditorState, item: Item, slot?: number): EditorState {
  const box = boxAt(s.root, s.cursor.path)
  box.items.splice(s.cursor.index, 0, item)
  if (slot === undefined) s.cursor.index++
  else {
    const inner = childBoxes(item)[slot]
    s.cursor = { path: [...s.cursor.path, s.cursor.index, slot], index: inner.items.length }
  }
  return s
}

// Where the operand ending at index i starts: a number or letter run, a
// bracket group with its function name, a box, or a base with its power.
function operandStart(items: Item[], i: number): number {
  if (i === 0) return 0
  const prev = items[i - 1]
  if (prev.kind === 'pow') return operandStart(items, i - 1)
  if (prev.kind !== 'char') return i - 1
  if (prev.ch === ')') {
    let depth = 0
    let j = i - 1
    for (; j >= 0; j--) {
      if (isChar(items[j], ')')) depth++
      if (isChar(items[j], '(') && --depth === 0) break
    }
    j = Math.max(j, 0)
    while (j > 0 && isChar(items[j - 1], /[a-z]/)) j-- // sin(x) → the whole call
    return j
  }
  const word = /[0-9.a-zπθ]/
  if (!word.test(prev.ch)) return i // an operator: nothing to take
  let j = i - 1
  while (j > 0 && isChar(items[j - 1], word)) j--
  return j
}

export function insertFrac(state: EditorState): EditorState {
  const s = clone(state)
  let num = takeSelection(s)
  if (!num.length) {
    const box = boxAt(s.root, s.cursor.path)
    const start = operandStart(box.items, s.cursor.index)
    num = box.items.splice(start, s.cursor.index - start)
    s.cursor.index = start
  }
  return place(s, { kind: 'frac', num: { items: num }, den: { items: [] } }, num.length ? 1 : 0)
}

export function insertPow(state: EditorState): EditorState {
  const s = clone(state)
  takeSelection(s)
  return place(s, { kind: 'pow', exp: { items: [] } }, 0)
}

export function insertSqrt(state: EditorState): EditorState {
  const s = clone(state)
  return place(s, { kind: 'sqrt', body: { items: takeSelection(s) } }, 0)
}

export function insertAbs(state: EditorState): EditorState {
  const s = clone(state)
  return place(s, { kind: 'abs', body: { items: takeSelection(s) } }, 0)
}

export function insertChar(state: EditorState, ch: string): EditorState {
  if (ch === '/') return insertFrac(state)
  if (ch === '^') return insertPow(state)
  if (ch === '|') return insertAbs(state)
  const s = clone(state)
  takeSelection(s)
  const box = boxAt(s.root, s.cursor.path)
  if (ch === ')' && isChar(box.items[s.cursor.index], ')')) {
    s.cursor.index++ // step over the ) that ( added
    return s
  }
  if (ch === '(') {
    box.items.splice(s.cursor.index, 0, char('('), char(')'))
    s.cursor.index++
    return s
  }
  place(s, char(ch))
  // Words that become symbols as soon as they are typed.
  const before = (n: number) => box.items.slice(s.cursor.index - n, s.cursor.index).map((it) => (it.kind === 'char' ? it.ch : '\u0000')).join('')
  if (before(4) === 'sqrt') {
    box.items.splice(s.cursor.index - 4, 4)
    s.cursor.index -= 4
    return place(s, { kind: 'sqrt', body: { items: [] } }, 0)
  }
  if (before(2) === 'pi') {
    box.items.splice(s.cursor.index - 2, 2, char('π'))
    s.cursor.index -= 1
  }
  return s
}

export function typeText(state: EditorState, text: string): EditorState {
  return [...text].reduce(insertChar, state)
}

// ---------------------------------------------------------------------------
// Moving

const parentOf = (c: Cursor) => ({ path: c.path.slice(0, -2), item: c.path[c.path.length - 2], slot: c.path[c.path.length - 1] })

export function moveLeft(state: EditorState): EditorState {
  const s = clone(state)
  s.anchor = null
  const box = boxAt(s.root, s.cursor.path)
  if (s.cursor.index > 0) {
    const item = box.items[s.cursor.index - 1]
    const kids = childBoxes(item)
    if (kids.length) s.cursor = { path: [...s.cursor.path, s.cursor.index - 1, kids.length - 1], index: kids[kids.length - 1].items.length }
    else s.cursor.index--
  } else if (s.cursor.path.length) {
    const p = parentOf(s.cursor)
    if (p.slot > 0) s.cursor = { path: [...p.path, p.item, p.slot - 1], index: boxAt(s.root, [...p.path, p.item, p.slot - 1]).items.length }
    else s.cursor = { path: p.path, index: p.item }
  }
  return s
}

export function moveRight(state: EditorState): EditorState {
  const s = clone(state)
  s.anchor = null
  const box = boxAt(s.root, s.cursor.path)
  if (s.cursor.index < box.items.length) {
    const item = box.items[s.cursor.index]
    if (childBoxes(item).length) s.cursor = { path: [...s.cursor.path, s.cursor.index, 0], index: 0 }
    else s.cursor.index++
  } else if (s.cursor.path.length) {
    const p = parentOf(s.cursor)
    const last = childBoxes(boxAt(s.root, p.path).items[p.item]).length - 1
    if (p.slot < last) s.cursor = { path: [...p.path, p.item, p.slot + 1], index: 0 }
    else s.cursor = { path: p.path, index: p.item + 1 }
  }
  return s
}

// The innermost fraction the cursor is in, and which part (0 num, 1 den).
function enclosingFrac(s: EditorState): { at: number; slot: number } | null {
  for (let at = s.cursor.path.length - 2; at >= 0; at -= 2) {
    const item = boxAt(s.root, s.cursor.path.slice(0, at)).items[s.cursor.path[at]]
    if (item.kind === 'frac') return { at, slot: s.cursor.path[at + 1] }
  }
  return null
}

function toFracPart(state: EditorState, slot: number): EditorState {
  const s = clone(state)
  s.anchor = null
  const f = enclosingFrac(s)
  if (!f || f.slot === slot) return s
  const path = [...s.cursor.path.slice(0, f.at + 1), slot]
  s.cursor = { path, index: Math.min(s.cursor.index, boxAt(s.root, path).items.length) }
  return s
}

export const moveUp = (state: EditorState): EditorState => toFracPart(state, 0)

export function moveDown(state: EditorState): EditorState {
  if (state.cursor.path.length) {
    const p = parentOf(state.cursor)
    if (boxAt(state.root, p.path).items[p.item].kind === 'pow') {
      const s = clone(state)
      s.anchor = null
      s.cursor = { path: p.path, index: p.item + 1 } // out of the exponent
      return s
    }
  }
  return toFracPart(state, 1)
}

export function home(state: EditorState): EditorState {
  const s = clone(state)
  s.anchor = null
  s.cursor = s.cursor.index > 0 ? { path: s.cursor.path, index: 0 } : { path: [], index: 0 }
  return s
}

export function end(state: EditorState): EditorState {
  const s = clone(state)
  s.anchor = null
  const len = boxAt(s.root, s.cursor.path).items.length
  s.cursor = s.cursor.index < len ? { path: s.cursor.path, index: len } : { path: [], index: s.root.items.length }
  return s
}

// ---------------------------------------------------------------------------
// Deleting

// Replaces the box item around the cursor by its contents, side by side.
// `after`: the cursor goes to the end of its part (Delete) instead of the start.
function unwrap(s: EditorState, after: boolean): EditorState {
  const p = parentOf(s.cursor)
  const parent = boxAt(s.root, p.path)
  const kids = childBoxes(parent.items[p.item])
  const before = kids.slice(0, p.slot).reduce((n, b) => n + b.items.length, 0)
  parent.items.splice(p.item, 1, ...kids.flatMap((b) => b.items))
  s.cursor = { path: p.path, index: p.item + before + (after ? kids[p.slot].items.length : 0) }
  return s
}

export function backspace(state: EditorState): EditorState {
  const s = clone(state)
  if (selection(s)) {
    takeSelection(s)
    return s
  }
  s.anchor = null
  const box = boxAt(s.root, s.cursor.path)
  if (s.cursor.index > 0) {
    if (box.items[s.cursor.index - 1].kind !== 'char') return moveLeft(s) // step in, do not delete a whole box
    box.items.splice(s.cursor.index - 1, 1)
    s.cursor.index--
    return s
  }
  return s.cursor.path.length ? unwrap(s, false) : s
}

export function del(state: EditorState): EditorState {
  const s = clone(state)
  if (selection(s)) {
    takeSelection(s)
    return s
  }
  s.anchor = null
  const box = boxAt(s.root, s.cursor.path)
  if (s.cursor.index < box.items.length) {
    if (box.items[s.cursor.index].kind !== 'char') return moveRight(s)
    box.items.splice(s.cursor.index, 1)
    return s
  }
  return s.cursor.path.length ? unwrap(s, true) : s
}

// ---------------------------------------------------------------------------
// Selecting (within one box)

function select(state: EditorState, step: number): EditorState {
  const s = clone(state)
  if (!s.anchor || !sameBox(s.anchor, s.cursor)) s.anchor = { path: [...s.cursor.path], index: s.cursor.index }
  const len = boxAt(s.root, s.cursor.path).items.length
  s.cursor.index = Math.max(0, Math.min(len, s.cursor.index + step))
  return s
}

export const selectLeft = (s: EditorState) => select(s, -1)
export const selectRight = (s: EditorState) => select(s, 1)

// ---------------------------------------------------------------------------
// A text picture of a state, for tests: {a}/{b} ^{e} √{b} |{b}| ‸ [ ]

export function debugView(s: EditorState): string {
  const sel = selection(s)
  const draw = (box: Box, path: number[]): string => {
    const here = sameBox({ path, index: 0 }, s.cursor)
    let out = ''
    for (let i = 0; i <= box.items.length; i++) {
      if (here && sel && i === sel.to) out += ']'
      if (here && sel && i === sel.from) out += '['
      if (here && i === s.cursor.index) out += '‸'
      const item = box.items[i]
      if (!item) break
      const kid = (slot: number) => draw(childBoxes(item)[slot], [...path, i, slot])
      if (item.kind === 'char') out += item.ch
      else if (item.kind === 'frac') out += `{${kid(0)}}/{${kid(1)}}`
      else if (item.kind === 'pow') out += `^{${kid(0)}}`
      else if (item.kind === 'sqrt') out += `√{${kid(0)}}`
      else out += `|{${kid(0)}}|`
    }
    return out
  }
  return draw(s.root, [])
}
