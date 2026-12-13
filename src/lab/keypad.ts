// keypad.ts: the on-screen maths keypad of Graph Lab. Each key either types
// text at the caret (replacing a selection) or moves, deletes or adds a row.

export type KeyKind = 'num' | 'op' | 'fn' | 'var' | 'ctl' | 'go'

export interface Key {
  label: string // what the button shows
  aria: string // what a screen reader says
  kind: KeyKind // sets the colour group
  insert?: string // text to type
  caretBack?: number // how far back from the end of `insert` the caret lands
  action?: 'left' | 'right' | 'back' | 'enter'
}

const k = (kind: KeyKind, label: string, aria: string, insert = label, caretBack = 0): Key => ({ kind, label, aria, insert, caretBack })
const num = (d: string) => k('num', d, d)
const fn = (name: string, aria: string) => k('fn', name, aria, `${name}()`, 1)
const v = (name: string) => k('var', name, name)

export interface KeyTab {
  id: 'main' | 'fn' | 'abc'
  label: string
  aria: string
  keys: Key[] // the left block, 3 keys across
}

// The left block changes with the tab. Numbers and operators stay in place so the hands never move.
export const TABS: KeyTab[] = [
  {
    id: 'main',
    label: '123',
    aria: 'Numbers and symbols',
    keys: [
      v('x'), v('y'), k('var', 'a', 'a'),
      k('fn', 'x²', 'x squared', '^2'), k('fn', 'xʸ', 'x to the power of', '^'), k('fn', '√', 'square root', 'sqrt()', 1),
      k('fn', '(', 'open bracket'), k('fn', ')', 'close bracket'), k('fn', '|a|', 'absolute value', '||', 1),
      k('fn', 'π', 'pi', 'pi'), k('fn', 'e', 'e'), k('fn', 'a⁄b', 'fraction', '()/()', 4),
    ],
  },
  {
    id: 'fn',
    label: 'f(x)',
    aria: 'Functions',
    keys: [
      fn('sin', 'sine'), fn('cos', 'cosine'), fn('tan', 'tangent'),
      fn('asin', 'inverse sine'), fn('acos', 'inverse cosine'), fn('atan', 'inverse tangent'),
      fn('ln', 'natural log'), fn('log', 'log base 10'), fn('exp', 'exponential'),
      fn('floor', 'round down'), fn('ceil', 'round up'), k('op', '<', 'less than'),
    ],
  },
  {
    id: 'abc',
    label: 'abc',
    aria: 'Letters',
    keys: ['x', 'y', 'a', 'b', 'c', 'd', 'k', 'm', 'n', 'p', 'q', 'r'].map(v),
  },
]

// Always shown: the digit block (3 across) and the operator block (2 across).
export const NUMBERS: Key[] = [
  num('7'), num('8'), num('9'),
  num('4'), num('5'), num('6'),
  num('1'), num('2'), num('3'),
  num('0'), num('.'), k('op', '=', 'equals', ' = '),
]

export const OPERATORS: Key[] = [
  k('op', '÷', 'divide', '/'), { kind: 'ctl', label: '⌫', aria: 'delete', action: 'back' },
  k('op', '×', 'times', '*'), { kind: 'ctl', label: '←', aria: 'move left', action: 'left' },
  k('op', '−', 'minus', '-'), { kind: 'ctl', label: '→', aria: 'move right', action: 'right' },
  k('op', '+', 'plus'), { kind: 'go', label: '↵', aria: 'new formula', action: 'enter' },
]

// Every key, for tests and lookups.
export const KEYS: Key[][] = [...TABS.map((t) => t.keys), NUMBERS, OPERATORS]

// The new text and caret after pressing `key` in a box holding `value`, with
// the selection from `start` to `end` (equal when nothing is selected).
// 'enter' changes nothing here: the page adds a new row instead.
export function applyKey(value: string, start: number, end: number, key: Key): { value: string; caret: number } {
  switch (key.action) {
    case 'left':
      return { value, caret: Math.max(0, start === end ? start - 1 : start) }
    case 'right':
      return { value, caret: Math.min(value.length, start === end ? end + 1 : end) }
    case 'back':
      if (start !== end) return { value: value.slice(0, start) + value.slice(end), caret: start }
      if (start === 0) return { value, caret: 0 }
      return { value: value.slice(0, start - 1) + value.slice(start), caret: start - 1 }
    case 'enter':
      return { value, caret: end }
  }
  const text = key.insert ?? key.label
  return { value: value.slice(0, start) + text + value.slice(end), caret: start + text.length - (key.caretBack ?? 0) }
}
