// Tests for the pure maths in src/maths.ts.
import { describe, it, expect } from 'vitest'
import { FUNCTIONS, transform, equationText, describeGraph } from '../src/maths.ts'

const square = FUNCTIONS.square.fn

describe('transform', () => {
  it('a = 2, c = 1, d = 3 puts the vertex of x² at (1, 3)', () => {
    const y = transform(square, { a: 2, b: 1, c: 1, d: 3 })
    expect(y(1)).toBe(3)
    // Every point a little to the left or right is higher, so (1, 3) is the lowest point.
    for (const x of [0, 0.5, 0.99, 1.01, 1.5, 2]) expect(y(x)).toBeGreaterThan(3)
  })

  it('a negative value flips the graph', () => {
    const y = transform(square, { a: -1, b: 1, c: 0, d: 0 })
    expect(y(2)).toBe(-4)
  })

  it('describes the vertex in words', () => {
    expect(describeGraph('square', { a: 2, b: 1, c: 1, d: 3 })).toContain('Lowest point at (1, 3)')
  })
})

describe('equationText', () => {
  const cases: [string, { a: number; b: number; c: number; d: number }, string][] = [
    ['square', { a: 1, b: 1, c: 0, d: 0 }, 'y = x²'],
    ['square', { a: 2, b: 1, c: 1, d: 3 }, 'y = 2(x − 1)² + 3'],
    ['sine', { a: 2, b: 2, c: 1, d: -1.5 }, 'y = 2 sin(2(x − 1)) − 1.5'],
    ['abs', { a: -1, b: 2, c: -2, d: -1.5 }, 'y = −|2(x + 2)| − 1.5'],
    ['abs', { a: 0, b: 1, c: 3, d: -1.5 }, 'y = −1.5'], // a = 0 leaves only d
  ]
  it.each(cases)('%s %o gives %s', (fname, params, expected) => {
    expect(equationText(fname, params)).toBe(expected)
  })
})

describe('0.05 steps in the equation', () => {
  it('writes 0.95 and 1.35 as typed', () => {
    expect(equationText('square', { a: 0.95, b: 1, c: 1.35, d: 0 })).toBe('y = 0.95(x − 1.35)²')
    expect(equationText('sine', { a: 1.35, b: 0.95, c: 0, d: -1.35 })).toBe('y = 1.35 sin(0.95x) − 1.35')
  })
})
