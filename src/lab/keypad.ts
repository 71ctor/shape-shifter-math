// keypad.ts: the on-screen maths keypad of Graph Lab. Each key either types
// text at the caret (replacing a selection) or moves, deletes or adds a row.

export interface Key {
  label: string // what the button shows
  aria: string // what a screen reader says
  insert?: string // text to type
  caretBack?: number // how far back from the end of `insert` the caret lands
  action?: 'left' | 'right' | 'back' | 'enter'
}

const t = (label: string, aria: string, insert = label, caretBack = 0): Key => ({ label, aria, insert, caretBack })
const fn = (name: string, aria: string): Key => t(name, aria, `${name}()`, 1)

// Rows of keys, in the order they are shown.
export const KEYS: Key[][] = [
  [t('x', 'x'), t('y', 'y'), t('a', 'a'), t('^', 'to the power of'), t('(', 'open bracket'), t(')', 'close bracket'), t('=', 'equals', ' = ')],
  [t('7', '7'), t('8', '8'), t('9', '9'), t('÷', 'divide', '/'), fn('sin', 'sine'), fn('cos', 'cosine'), fn('tan', 'tangent')],
  [t('4', '4'), t('5', '5'), t('6', '6'), t('×', 'times', '*'), t('√', 'square root', 'sqrt()', 1), t('|a|', 'absolute value', '||', 1), fn('ln', 'natural log')],
  [t('1', '1'), t('2', '2'), t('3', '3'), t('−', 'minus', '-'), t('π', 'pi', 'pi'), t('e', 'e'), fn('log', 'log base 10')],
  [t('0', '0'), t('.', 'point'), t('<', 'less than'), t('+', 'plus'), { label: '←', aria: 'move left', action: 'left' }, { label: '→', aria: 'move right', action: 'right' }, { label: '⌫', aria: 'delete', action: 'back' }],
  [{ label: '↵', aria: 'new formula', action: 'enter' }],
]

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
