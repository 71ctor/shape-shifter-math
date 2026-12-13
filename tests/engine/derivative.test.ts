import { describe, it, expect } from 'vitest'
import { parseFunction } from '../../src/engine/expression.ts'
import { derivative } from '../../src/engine/derivative.ts'
import { compile } from '../../src/lab/evaluate.ts'

function derive(text: string) {
  const f = parseFunction(text)
  if (!f.ok) throw new Error(f.message)
  const r = derivative(f.tree)
  if (!r.ok) throw new Error(r.message)
  const calc = compile(r.tree)
  return { text: r.text, at: (x: number) => calc({ x }), f: f.fn }
}

const XS = [-2.7, -1.3, -0.4, 0.3, 0.9, 1.6, 2.4]
// Central difference, used in tests only.
const numeric = (f: (x: number) => number, x: number) => (f(x + 1e-6) - f(x - 1e-6)) / 2e-6

describe('derivative: the brief\'s cases', () => {
  it('x^2 gives 2x', () => expect(derive('x^2').text).toBe('2x'))
  it('sin(x) gives cos(x)', () => expect(derive('sin(x)').text).toBe('cos(x)'))
  it('3x^2 - 2x + 1 gives 6x - 2', () => expect(derive('3x^2 - 2x + 1').text).toBe('6x - 2'))
  it('ln(x) gives 1/x', () => expect(derive('ln(x)').text).toBe('1/x'))
  it('constants and x', () => {
    expect(derive('5').text).toBe('0')
    expect(derive('x').text).toBe('1')
  })
})

describe('derivative: matches the true slope by value', () => {
  const cases = [
    'x^2', 'x^3', '3x^2 - 2x + 1', '-x^2', '5', 'x/3', '1/x', 'x^(1/3)', 'sqrt(x)', 'x^-2',
    'sin(x)', 'cos(x)', 'tan(x)', 'exp(x)', 'exp(-x^2)', 'ln(x)', 'log(x)', 'e^x', '2^x', 'x^x',
    'x sin(x)', 'sin(x)/x', 'sin(x^2)', 'sqrt(x^2 + 1)', 'abs(x)', 'abs(x^2 - 1)', 'cbrt(x)', 'atan(x)', 'asin(x/4)', 'acos(x/4)',
    '(x+1)^3', '1/(x^2+1)', 'x^2 exp(-x)', 'ln(x^2+1)', 'sin(cos(x))', 'pi x^2', '2sin(3x)', 'x^e',
  ]
  for (const text of cases) {
    it(text, () => {
      const r = derive(text)
      for (const x of XS) {
        const want = numeric(r.f, x)
        if (!Number.isFinite(want)) continue
        expect(r.at(x)).toBeCloseTo(want, 4)
      }
    })
  }
})

describe('derivative: the text parses back', () => {
  for (const text of ['x^2', '3x^2 - 2x + 1', 'exp(-x^2)', 'x sin(x)', 'sin(x)/x', 'x^(1/3)', 'sqrt(x)', 'x^x', '2^x', 'abs(x)', 'tan(x)', 'x^2 exp(-x)', 'log(x)']) {
    it(text, () => {
      const r = derive(text)
      const back = parseFunction(r.text)
      expect(back.ok).toBe(true)
      if (!back.ok) return
      for (const x of XS) {
        const a = r.at(x)
        const b = back.fn(x)
        if (Number.isNaN(a)) expect(b).toBeNaN()
        else expect(b).toBeCloseTo(a, 8)
      }
    })
  }
})

describe('derivative: special forms', () => {
  it('exp(-x^2) is -2x exp(-x^2) in an equal form', () => {
    const r = derive('exp(-x^2)')
    for (const x of XS) expect(r.at(x)).toBeCloseTo(-2 * x * Math.exp(-x * x), 10)
  })
  it('x sin(x) is sin(x) + x cos(x)', () => {
    const r = derive('x sin(x)')
    for (const x of XS) expect(r.at(x)).toBeCloseTo(Math.sin(x) + x * Math.cos(x), 10)
  })
  it('sin(x)/x is (x cos(x) - sin(x))/x^2', () => {
    const r = derive('sin(x)/x')
    for (const x of XS) expect(r.at(x)).toBeCloseTo((x * Math.cos(x) - Math.sin(x)) / (x * x), 10)
  })
  it('abs(x) is x/abs(x), undefined at 0, not sign(x)', () => {
    const r = derive('abs(x)')
    expect(r.at(0)).toBeNaN()
    expect(r.at(3)).toBe(1)
    expect(r.at(-3)).toBe(-1)
  })
})

describe('derivative: unsupported functions', () => {
  for (const name of ['floor', 'round', 'sign', 'ceil']) {
    it(name, () => {
      const f = parseFunction(`${name}(x)`)
      if (!f.ok) throw new Error(f.message)
      const r = derivative(f.tree)
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.message).toContain(name)
    })
  }
  it('min and max', () => {
    const f = parseFunction('max(x, 1)')
    if (!f.ok) throw new Error(f.message)
    const r = derivative(f.tree)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.message).toContain('max')
  })
})
