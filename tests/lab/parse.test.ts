// Tests for the Graph Lab formula reader (src/lab/parse.ts).
import { describe, it, expect } from 'vitest'
import { parseRow, normalize, type Node, type ParseResult } from '../../src/lab/parse.ts'

const num = (value: number): Node => ({ type: 'num', value })
const v = (name: string): Node => ({ type: 'var', name })
const bin = (op: '+' | '-' | '*' | '/' | '^', left: Node, right: Node): Node => ({ type: 'bin', op, left, right })
const call = (name: string, ...args: Node[]): Node => ({ type: 'call', name, args })

// The left side of a row that must parse.
function expr(text: string): Node {
  const r = parseRow(text)
  if (!r.ok) throw new Error(`did not parse: ${text}: ${r.error}`)
  return r.relation.left
}
function fail(text: string): Extract<ParseResult, { ok: false }> {
  const r = parseRow(text)
  if (r.ok) throw new Error(`should not parse: ${text}`)
  return r
}

describe('parseRow', () => {
  it('reads implicit multiplication', () => {
    expect(expr('2x')).toEqual(bin('*', num(2), v('x')))
    expect(expr('2(x+1)')).toEqual(bin('*', num(2), bin('+', v('x'), num(1))))
    expect(expr('(x+1)(x-1)')).toEqual(bin('*', bin('+', v('x'), num(1)), bin('-', v('x'), num(1))))
    expect(expr('x sin(x)')).toEqual(bin('*', v('x'), call('sin', v('x'))))
    expect(expr('3pi')).toEqual(bin('*', num(3), { type: 'const', name: 'pi' }))
    expect(expr('ab')).toEqual(bin('*', v('a'), v('b')))
  })

  it('splits letter runs greedily into built-ins and single letters', () => {
    expect(expr('sinx')).toEqual(call('sin', v('x')))
    expect(expr('xsin(x)')).toEqual(bin('*', v('x'), call('sin', v('x'))))
    expect(expr('sqrt(x)')).toEqual(call('sqrt', v('x')))
  })

  it('gives ^ the right associativity and binds it tighter than unary minus', () => {
    expect(expr('-x^2')).toEqual({ type: 'neg', arg: bin('^', v('x'), num(2)) })
    expect(expr('2^3^2')).toEqual(bin('^', num(2), bin('^', num(3), num(2))))
  })

  it('reads |…| as abs', () => {
    expect(expr('|x - 3|')).toEqual(call('abs', bin('-', v('x'), num(3))))
    expect(expr('|x|+|x|')).toEqual(bin('+', call('abs', v('x')), call('abs', v('x'))))
  })

  it('reads min and max with several arguments', () => {
    expect(expr('min(2, x)')).toEqual(call('min', num(2), v('x')))
  })

  it('reads relations', () => {
    const r = parseRow('y = x^2')
    expect(r.ok && r.relation.op).toBe('=')
    const g = parseRow('y >= x')
    expect(g.ok && g.relation.op).toBe('>=')
    const bare = parseRow('x^2')
    expect(bare.ok && bare.relation).toEqual({ left: bin('^', v('x'), num(2)), op: null, right: null })
  })

  it('normalizes unicode and case', () => {
    expect(normalize('2·x − 3²')).toBe('2*x - 3^2')
    expect(normalize('π θ ÷ × ≤ ≥ ³')).toBe('pi theta / * <= >= ^3')
    expect(parseRow('Y = SIN( X )')).toEqual(parseRow('y = sin(x)'))
  })

  it('reads 2e3 as 2·e·3', () => {
    expect(expr('2e3')).toEqual(bin('*', bin('*', num(2), { type: 'const', name: 'e' }), num(3)))
  })

  it('parses 100 nested brackets without crashing', () => {
    expect(parseRow('('.repeat(100) + 'x' + ')'.repeat(100)).ok).toBe(true)
  })

  it('explains errors with a position', () => {
    expect(fail('sin(x').error).toContain('closing bracket')
    expect(fail('2+').error).toContain('missing after +')
    expect(fail('x$')).toMatchObject({ error: 'Unknown symbol $', position: 1 })
    fail('x = = 2')
    fail('')
  })
})
