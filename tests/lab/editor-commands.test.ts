// Tests for the maths editor commands (src/lab/editor/commands.ts).
// debugView draws a state as text: {a}/{b} fraction, ^{e} power, √{b} root,
// |{b}| absolute value, ‸ the cursor, and [ ] around a selection.
import { describe, it, expect } from 'vitest'
import { emptyState, toText, type EditorState } from '../../src/lab/editor/model.ts'
import {
  typeText, insertChar, insertSqrt, moveLeft, moveRight, moveUp, moveDown, home, end,
  backspace, del, selectLeft, debugView,
} from '../../src/lab/editor/commands.ts'

const typed = (text: string, s: EditorState = emptyState()) => typeText(s, text)
const times = (n: number, f: (s: EditorState) => EditorState, s: EditorState) => {
  for (let i = 0; i < n; i++) s = f(s)
  return s
}

describe('typing builds the structure', () => {
  it('makes 3x the numerator when / is typed, and keeps typing in the denominator', () => {
    const s = typed('3x/2')
    expect(debugView(s)).toBe('{3x}/{2‸}')
    const after = typeText(moveRight(s), '+2')
    expect(debugView(after)).toBe('{3x}/{2}+2‸')
    expect(toText(after.root)).toBe('3x/2+2')
  })

  it('takes a whole function call or bracket group as the numerator', () => {
    expect(debugView(typed('sin(x)/'))).toBe('{sin(x)}/{‸}')
    expect(debugView(typed('2(x+1)/'))).toBe('2{(x+1)}/{‸}')
  })

  it('takes a power with its base as the numerator', () => {
    expect(debugView(typeText(moveRight(typed('x^2')), '/'))).toBe('{x^{2}}/{‸}')
  })

  it('starts in an empty numerator when there is nothing before /', () => {
    expect(debugView(typed('/'))).toBe('{‸}/{}')
    expect(debugView(typed('1+/'))).toBe('1+{‸}/{}')
  })

  it('makes a selection the numerator', () => {
    expect(debugView(insertChar(times(3, selectLeft, typed('a+b')), '/'))).toBe('{a+b}/{‸}')
  })

  it('opens boxes for ^, sqrt, |, and turns pi into π', () => {
    expect(debugView(typed('x^'))).toBe('x^{‸}')
    expect(debugView(typed('sqrt'))).toBe('√{‸}')
    expect(debugView(insertSqrt(emptyState()))).toBe('√{‸}')
    expect(debugView(typed('|'))).toBe('|{‸}|')
    expect(debugView(typed('2pi'))).toBe('2π‸')
  })

  it('adds a matching ) and steps over it', () => {
    expect(debugView(typed('('))).toBe('(‸)')
    expect(debugView(typed('(x)'))).toBe('(x)‸')
  })

  it('replaces a selection with what is typed', () => {
    expect(debugView(typeText(times(2, selectLeft, typed('x+12')), '5'))).toBe('x+5‸')
  })
})

describe('moving', () => {
  it('walks through a fraction in reading order with ← and →', () => {
    let s = typed('1/2') // {1}/{2‸}
    s = moveLeft(s)
    expect(debugView(s)).toBe('{1}/{‸2}')
    s = moveLeft(s)
    expect(debugView(s)).toBe('{1‸}/{2}')
    s = moveLeft(moveLeft(s))
    expect(debugView(s)).toBe('‸{1}/{2}')
    s = moveRight(s)
    expect(debugView(s)).toBe('{‸1}/{2}')
    expect(debugView(times(4, moveRight, s))).toBe('{1}/{2}‸')
  })

  it('moves between numerator and denominator with ↑ and ↓, and out of an exponent with ↓', () => {
    const s = typed('1/2')
    expect(debugView(moveUp(s))).toBe('{1‸}/{2}')
    expect(debugView(moveDown(moveUp(s)))).toBe('{1}/{2‸}')
    expect(debugView(moveDown(typed('x^2')))).toBe('x^{2}‸')
  })

  it('goes to the start of the box with Home, and of the whole formula on a second press', () => {
    const s = typeText(typed('5+'), '1/23') // 5+{1}/{23‸}
    expect(debugView(home(s))).toBe('5+{1}/{‸23}')
    expect(debugView(home(home(s)))).toBe('‸5+{1}/{23}')
    expect(debugView(end(home(home(s))))).toBe('5+{1}/{23}‸')
  })
})

describe('deleting', () => {
  it('deletes the character before the cursor', () => {
    expect(debugView(backspace(typed('x+1')))).toBe('x+‸')
    expect(debugView(backspace(emptyState()))).toBe('‸')
  })

  it('steps into a box instead of deleting it in one go', () => {
    expect(debugView(backspace(moveRight(typed('1/2'))))).toBe('{1}/{2‸}')
  })

  it('takes a fraction apart with Backspace at the start of the denominator, losing nothing', () => {
    const s = moveLeft(typed('1/2')) // {1}/{‸2}
    expect(debugView(backspace(s))).toBe('1‸2')
  })

  it('takes a power apart from the start of its exponent', () => {
    expect(debugView(backspace(moveLeft(typed('x^2'))))).toBe('x‸2')
  })

  it('deletes forwards with Delete', () => {
    expect(debugView(del(home(typed('x+1'))))).toBe('‸+1')
    expect(debugView(del(typed('x+1')))).toBe('x+1‸')
  })

  it('deletes a selection', () => {
    expect(debugView(backspace(times(2, selectLeft, typed('x+12'))))).toBe('x+‸')
  })
})

describe('debugView', () => {
  it('marks a selection', () => {
    expect(debugView(times(2, selectLeft, typed('abc')))).toBe('a[‸bc]') // the cursor is at the start of the selection
  })
})
