// Acceptance cases from the Implementation Brief, section 9 (Mathematical computation).
// Full path: text -> parseFunction -> derivative -> tangentAt.
// Tolerance: derivatives and slopes are compared with a relative tolerance of 1e-9
// (absolute 1e-9 near zero). The central difference check, which exists only in this
// test file, uses a looser 1e-5 because the difference quotient itself carries error.
import { describe, it, expect } from 'vitest'
import { parseFunction } from '../../src/engine/expression.ts'
import { derivative } from '../../src/engine/derivative.ts'
import { tangentAt } from '../../src/engine/tangent.ts'
import { compile } from '../../src/lab/evaluate.ts'

const REL = 1e-9
const NUMERIC = 1e-5
const close = (a: number, b: number, tol = REL) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))

function run(text: string) {
  const f = parseFunction(text)
  if (!f.ok) throw new Error(`parse failed: ${f.message}`)
  const d = derivative(f.tree)
  if (!d.ok) throw new Error(`derivative failed: ${d.message}`)
  const calc = compile(d.tree)
  const fPrime = (x: number) => calc({ x })
  return { f: f.fn, fPrime, text: d.text, tangent: (x0: number) => tangentAt(f.fn, fPrime, x0) }
}
const XS = [-3.1, -1.7, -0.6, 0.4, 1.2, 2.5, 3.3]
const central = (f: (x: number) => number, x: number) => (f(x + 1e-6) - f(x - 1e-6)) / 2e-6

describe('Brief 9: x^2 produces derivative 2x', () => {
  const r = run('x^2')
  it('has the text 2x', () => expect(r.text).toBe('2x'))
  it('equals 2x at many points', () => { for (const x of XS) expect(close(r.fPrime(x), 2 * x)).toBe(true) })
  it('agrees with a central difference', () => { for (const x of XS) expect(close(r.fPrime(x), central(r.f, x), NUMERIC)).toBe(true) })
})

describe('Brief 9: sin(x) produces derivative cos(x)', () => {
  const r = run('sin(x)')
  it('has the text cos(x)', () => expect(r.text).toBe('cos(x)'))
  it('equals cos(x) at many points', () => { for (const x of XS) expect(close(r.fPrime(x), Math.cos(x))).toBe(true) })
  it('agrees with a central difference', () => { for (const x of XS) expect(close(r.fPrime(x), central(r.f, x), NUMERIC)).toBe(true) })
})

describe('Brief 9: 3x^2 - 2x + 1 produces derivative 6x - 2', () => {
  const r = run('3x^2 - 2x + 1')
  it('has the text 6x - 2', () => expect(r.text).toBe('6x - 2'))
  it('equals 6x - 2 at many points', () => { for (const x of XS) expect(close(r.fPrime(x), 6 * x - 2)).toBe(true) })
  it('agrees with a central difference', () => { for (const x of XS) expect(close(r.fPrime(x), central(r.f, x), NUMERIC)).toBe(true) })
})

describe('Brief 9: tangent lines use the correct point and derivative value', () => {
  const cases: Array<[string, string, number, number, number, string]> = [
    // name, function, x0, y0, slope, line text
    ['x^2 at 3', 'x^2', 3, 9, 6, 'y = 6x - 9'],
    ['sin(x) at 0', 'sin(x)', 0, 0, 1, 'y = x'],
    ['3x^2 - 2x + 1 at 1', '3x^2 - 2x + 1', 1, 2, 4, 'y = 4x - 2'],
    ['x^3 at 2', 'x^3', 2, 8, 12, 'y = 12x - 16'],
    ['exp(x) at 0', 'exp(x)', 0, 1, 1, 'y = x + 1'],
    ['1/x at 1', '1/x', 1, 1, -1, 'y = -x + 2'],
    ['x^2 at -2', 'x^2', -2, 4, -4, 'y = -4x - 4'],
  ]
  for (const [name, text, x0, y0, slope, line] of cases) {
    it(name, () => {
      const t = run(text).tangent(x0)
      expect(t.kind).toBe('tangent')
      if (t.kind !== 'tangent') return
      expect(close(t.y0, y0)).toBe(true)
      expect(close(t.slope, slope)).toBe(true)
      expect(t.line.text).toBe(line)
    })
  }
  it('the line passes through the point and has the slope', () => {
    const t = run('x^3 - 2x').tangent(1.5)
    if (t.kind !== 'tangent') throw new Error('expected tangent')
    expect(close(t.line.slope * 1.5 + t.line.intercept, t.y0)).toBe(true)
  })
})

describe('Brief 7 and 9: no misleading tangent where there is none', () => {
  it('1/x at 0 has no tangent', () => expect(run('1/x').tangent(0).kind).toBe('undefined'))
  it('abs(x) at 0 has no tangent', () => expect(run('abs(x)').tangent(0).kind).toBe('not-differentiable'))
  it('sqrt(x) at 0 has no tangent', () => expect(run('sqrt(x)').tangent(0).kind).toBe('vertical'))
})

describe('Brief 3.1: invalid input gives a message, not a crash', () => {
  for (const text of ['', 'x +', 'sin(', 'x + y', 'floor(']) {
    it(`"${text}"`, () => {
      const f = parseFunction(text)
      expect(f.ok).toBe(false)
      if (!f.ok) expect(f.message.length).toBeGreaterThan(0)
    })
  }
})
