import { describe, it, expect } from 'vitest'
import { parseFunction } from '../../src/engine/expression.ts'

function fnOf(text: string) {
  const r = parseFunction(text)
  if (!r.ok) throw new Error(`did not parse: ${text}: ${r.message}`)
  return r.fn
}
function message(text: string): string {
  const r = parseFunction(text)
  if (r.ok) throw new Error(`should not parse: ${text}`)
  return r.message
}

describe('parseFunction', () => {
  it('reads implicit multiplication', () => {
    expect(fnOf('3x^2')(2)).toBe(12)
    expect(fnOf('2sin(x)')(Math.PI / 2)).toBeCloseTo(2)
  })
  it('accepts f(x) = and y = prefixes', () => {
    expect(fnOf('f(x) = sin(x)')(Math.PI / 2)).toBeCloseTo(1)
    expect(fnOf('y = sin(x)')(Math.PI / 2)).toBeCloseTo(1)
    expect(fnOf('F(X) = X^2')(3)).toBe(9)
  })
  it('names a wrong variable', () => {
    expect(message('x + y')).toContain('y')
    expect(message('x + y')).toContain('Use x')
    expect(message('a x^2')).toContain('a')
  })
  it('fails on empty and half typed text without throwing', () => {
    for (const t of ['', '   ', 'sin(', '3+', '(', 'x^', '*x', '))']) {
      expect(() => parseFunction(t)).not.toThrow()
      expect(message(t).length).toBeGreaterThan(0)
    }
  })
  it('rejects other relations', () => {
    expect(message('x < 2').length).toBeGreaterThan(0)
    expect(message('x = 2').length).toBeGreaterThan(0)
  })
  it('does not run text as code', () => {
    expect(message('alert(1)').length).toBeGreaterThan(0)
    expect(message('process.exit()').length).toBeGreaterThan(0)
  })
  it('keeps the maths right', () => {
    expect(fnOf('2^3^2')(0)).toBe(512)
    expect(fnOf('-x^2')(3)).toBe(-9)
    expect(fnOf('sin(pi/2)')(0)).toBeCloseTo(1)
    expect(fnOf('e^x')(0)).toBeCloseTo(1)
    expect(fnOf('exp(-x^2)')(0)).toBe(1)
    expect(fnOf('ln(x)')(Math.E)).toBeCloseTo(1)
    expect(fnOf('sqrt(x)')(-1)).toBeNaN()
    expect(fnOf('1/x')(0)).toBe(Infinity)
  })
})
