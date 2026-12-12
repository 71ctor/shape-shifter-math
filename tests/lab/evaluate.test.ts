// Tests for the Graph Lab calculator (src/lab/evaluate.ts).
import { describe, it, expect } from 'vitest'
import { parseRow, type Node } from '../../src/lab/parse.ts'
import { compile, freeVariables } from '../../src/lab/evaluate.ts'

function left(text: string): Node {
  const r = parseRow(text)
  if (!r.ok) throw new Error(r.error)
  return r.relation.left
}
const f = (text: string) => compile(left(text))

describe('compile', () => {
  it('calculates', () => {
    expect(f('2x+1')({ x: 3 })).toBe(7)
    expect(f('-x^2')({ x: 3 })).toBe(-9)
    expect(f('2^3^2')({})).toBe(512)
    expect(f('sin(pi/2)')({})).toBeCloseTo(1)
    expect(f('(x+1)(x-1)')({ x: 3 })).toBe(8)
    expect(f('|x - 3|')({ x: 1 })).toBe(2)
    expect(f('2·x − 3²')({ x: 1 })).toBe(-7)
    expect(f('log(100)')({})).toBe(2)
    expect(f('min(2, 3)')({})).toBe(2)
    expect(f('2e3')({})).toBeCloseTo(6 * Math.E)
  })

  it('gives NaN outside the domain and for unknown letters', () => {
    expect(f('sqrt(-1)')({})).toBeNaN()
    expect(f('a x')({ x: 1 })).toBeNaN()
  })
})

describe('freeVariables', () => {
  it('lists the letters used, without constants', () => {
    expect([...freeVariables(left('a x^2 + k'))].sort()).toEqual(['a', 'k', 'x'])
    expect(freeVariables(left('2pi e')).size).toBe(0)
  })
})
