// Tests for the on-screen keypad (src/lab/keypad.ts) and trace (src/lab/trace.ts).
import { describe, it, expect } from 'vitest'
import { KEYS, applyKey } from '../../src/lab/keypad.ts'
import { nearestCurve } from '../../src/lab/trace.ts'

const key = (label: string) => {
  const k = KEYS.flat().find((x) => x.label === label)
  if (!k) throw new Error(`no key ${label}`)
  return k
}

describe('applyKey', () => {
  it('types at the caret and replaces a selection', () => {
    expect(applyKey('y = x', 5, 5, key('+'))).toEqual({ value: 'y = x+', caret: 6 })
    expect(applyKey('y = 123', 4, 7, key('7'))).toEqual({ value: 'y = 7', caret: 5 })
  })

  it('puts the caret inside brackets and bars', () => {
    expect(applyKey('y = ', 4, 4, key('√'))).toEqual({ value: 'y = sqrt()', caret: 9 })
    expect(applyKey('y = ', 4, 4, key('|a|'))).toEqual({ value: 'y = ||', caret: 5 })
    expect(applyKey('y = ', 4, 4, key('sin'))).toEqual({ value: 'y = sin()', caret: 8 })
  })

  it('moves and deletes', () => {
    expect(applyKey('abc', 2, 2, key('⌫'))).toEqual({ value: 'ac', caret: 1 })
    expect(applyKey('abc', 0, 0, key('⌫'))).toEqual({ value: 'abc', caret: 0 })
    expect(applyKey('abc', 1, 3, key('⌫'))).toEqual({ value: 'a', caret: 1 })
    expect(applyKey('abc', 1, 1, key('←'))).toEqual({ value: 'abc', caret: 0 })
    expect(applyKey('abc', 3, 3, key('→'))).toEqual({ value: 'abc', caret: 3 })
  })

  it('gives every key a screen reader label', () => {
    for (const k of KEYS.flat()) expect(k.aria.length, k.label).toBeGreaterThan(0)
  })
})

describe('nearestCurve', () => {
  it('traces the nearest curve within the tolerance', () => {
    const curves = [{ id: 'a', fn: (x: number) => x }, { id: 'b', fn: (x: number) => x * x }]
    expect(nearestCurve(curves, 2, 3.9, 0.5)).toEqual({ id: 'b', x: 2, y: 4 })
    expect(nearestCurve(curves, 2, 10, 0.5)).toBeNull()
  })
})
