import { describe, it, expect } from 'vitest'
import { parseFunction } from '../../src/engine/expression.ts'
import { derivative } from '../../src/engine/derivative.ts'
import { tangentAt } from '../../src/engine/tangent.ts'
import { compile } from '../../src/lab/evaluate.ts'

function at(text: string, x0: number) {
  const f = parseFunction(text)
  if (!f.ok) throw new Error(f.message)
  const d = derivative(f.tree)
  if (!d.ok) throw new Error(d.message)
  const calc = compile(d.tree)
  return tangentAt(f.fn, (x) => calc({ x }), x0)
}

describe('tangentAt: tangent lines', () => {
  it('x^2 at 3: slope 6, line y = 6x - 9', () => {
    const t = at('x^2', 3)
    expect(t.kind).toBe('tangent')
    if (t.kind !== 'tangent') return
    expect(t.y0).toBe(9)
    expect(t.slope).toBe(6)
    expect(t.line.intercept).toBe(-9)
    expect(t.line.text).toBe('y = 6x - 9')
  })
  it('sin(x) at 0: slope 1, line y = x', () => {
    const t = at('sin(x)', 0)
    expect(t.kind).toBe('tangent')
    if (t.kind !== 'tangent') return
    expect(t.slope).toBe(1)
    expect(t.line.text).toBe('y = x')
  })
  it('x^3 at 0: flat tangent y = 0', () => {
    const t = at('x^3', 0)
    expect(t.kind).toBe('tangent')
    if (t.kind !== 'tangent') return
    expect(t.slope).toBe(0)
    expect(t.line.text).toBe('y = 0')
  })
  it('line text covers signs', () => {
    const t = at('-2x + 1', 5)
    if (t.kind !== 'tangent') throw new Error('expected tangent')
    expect(t.line.text).toBe('y = -2x + 1')
  })
  it('uses the exact derivative at the point', () => {
    const t = at('3x^2 - 2x + 1', 2)
    if (t.kind !== 'tangent') throw new Error('expected tangent')
    expect(t.slope).toBe(10) // 6*2 - 2
    expect(t.y0).toBe(9)
    expect(t.line.intercept).toBe(9 - 20)
  })
})

describe('tangentAt: honest answers', () => {
  it('1/x at 0 is undefined', () => {
    const t = at('1/x', 0)
    expect(t.kind).toBe('undefined')
  })
  it('ln(x) and sqrt(x) outside their domain are undefined', () => {
    expect(at('ln(x)', -1).kind).toBe('undefined')
    expect(at('sqrt(x)', -2).kind).toBe('undefined')
  })
  it('abs(x) at 0 is not differentiable, with both sides named', () => {
    const t = at('abs(x)', 0)
    expect(t.kind).toBe('not-differentiable')
    if (t.kind === 'not-differentiable') expect(t.reason).toMatch(/-1.*1/)
  })
  it('abs(x) away from 0 has a tangent', () => {
    const t = at('abs(x)', -2)
    expect(t.kind).toBe('tangent')
    if (t.kind === 'tangent') expect(t.slope).toBe(-1)
  })
  it('sqrt(x) and x^(1/3) at 0 are vertical', () => {
    expect(at('sqrt(x)', 0).kind).toBe('vertical')
    expect(at('x^(1/3)', 0).kind).toBe('vertical')
    expect(at('cbrt(x)', 0).kind).toBe('vertical')
  })
  it('a cusp (sqrt(abs(x)) at 0) is not differentiable', () => {
    expect(at('sqrt(abs(x))', 0).kind).toBe('not-differentiable')
  })
  it('every result has a plain reason or a line', () => {
    for (const [t, x] of [['1/x', 0], ['abs(x)', 0], ['sqrt(x)', 0]] as const) {
      const r = at(t, x)
      if (r.kind !== 'tangent') expect(r.reason.length).toBeGreaterThan(10)
    }
  })
  it('never throws on odd input', () => {
    expect(() => tangentAt(() => NaN, () => NaN, 1)).not.toThrow()
    expect(tangentAt(() => 1, () => 0, NaN).kind).toBe('undefined')
    expect(tangentAt(Math.sin, () => Infinity, 0).kind).not.toBe('tangent')
  })
  it('steep but smooth functions keep their tangent', () => {
    expect(at('exp(10x)', 1).kind).toBe('tangent')
    expect(at('sin(100x)', 0.3).kind).toBe('tangent')
    expect(at('x^3', 90).kind).toBe('tangent')
  })
})
