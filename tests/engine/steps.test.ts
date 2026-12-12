import { describe, it, expect } from 'vitest'
import { derivationSteps, MAX_STEPS, type Step } from '../../src/engine/steps.ts'
import { derivative } from '../../src/engine/derivative.ts'
import { parseFunction } from '../../src/engine/expression.ts'
import { compile } from '../../src/lab/evaluate.ts'

function stepsOf(text: string): Step[] {
  const p = parseFunction(text)
  if (!p.ok) throw new Error(text)
  const r = derivationSteps(p.tree)
  if (!r.ok) throw new Error(r.message)
  return r.steps
}
const rules = (t: string) => stepsOf(t).map((s) => s.rule)

// A fixed list of 20 pseudo-random points (the same every run), kept away from 0 and poles.
const points = Array.from({ length: 20 }, (_, i) => 0.37 + ((i * 7919) % 1000) / 311 * (i % 2 ? 1 : -0.4))

function agree(a: Step['assembledTree'], b: Step['resultTree']): void {
  const fa = compile(a)
  const fb = compile(b)
  for (const x of points) {
    const va = fa({ x })
    const vb = fb({ x })
    if (Number.isFinite(va) || Number.isFinite(vb)) expect(va).toBeCloseTo(vb, 8)
  }
}

describe('the rules named for the ticket cases', () => {
  it('x^2: one power rule step giving 2x', () => {
    const s = stepsOf('x^2')
    expect(s.length).toBe(1)
    expect(s[0].rule).toBe('Power rule')
    expect(s[0].result).toBe('2x')
    expect(s[0].assembled).toBe('2x')
  })
  it('sin(x^2): the chain rule with outer cos(x^2) and inner 2x', () => {
    const s = stepsOf('sin(x^2)')
    expect(s[0].rule).toBe('Chain rule')
    expect(s[0].says).toContain('outer derivative is cos(x^2)')
    expect(s[0].says).toContain('inner derivative is 2x')
    expect(s[0].result).toBe('2x * cos(x^2)')
    expect(rules('sin(x^2)')).toEqual(['Chain rule', 'Power rule'])
  })
  it('x*sin(x): the product rule', () => {
    expect(rules('x*sin(x)')).toEqual(['Product rule', 'Known derivative'])
    expect(stepsOf('x*sin(x)')[0].assembled).toContain('cos(x)')
  })
  it('exp(-x^2): the chain rule', () => {
    expect(rules('exp(-x^2)')[0]).toBe('Chain rule')
    expect(stepsOf('exp(-x^2)')[0].says).toContain('outer derivative is exp(-x^2)')
  })
  it('the brief cases: 3x^2 - 2x + 1 and sin(x)', () => {
    const s = stepsOf('3x^2 - 2x + 1')
    expect(s[0].rule).toBe('Sum rule')
    expect(s[0].result).toBe('6x - 2')
    expect(rules('sin(x)')).toEqual(['Known derivative'])
    expect(stepsOf('sin(x)')[0].result).toBe('cos(x)')
  })
  it('other rules are named: quotient, constant multiple, constant, exponential, general power', () => {
    expect(rules('x/(x+1)')[0]).toBe('Quotient rule')
    expect(rules('x/2')[0]).toBe('Constant multiple rule')
    expect(rules('5')[0]).toBe('Constant rule')
    expect(rules('x')[0]).toBe('Variable rule')
    expect(rules('2^x')[0]).toBe('Exponential rule')
    expect(rules('x^x')[0]).toBe('General power rule')
    expect(rules('(3x+1)^2')[0]).toBe('Chain rule')
    expect(rules('sqrt(x)')[0]).toBe('Known derivative')
    expect(rules('-x^2')[0]).toBe('Constant multiple rule')
  })
})

describe('the steps add up to the exact derivative', () => {
  const cases = ['x^2', '3x^2 - 2x + 1', 'sin(x)', 'exp(-x^2)', 'sin(x^2)', 'x*sin(x)', 'x/(x+1)', 'cos(3x)', '(3x+1)^5', 'sqrt(x^2 + 1)', 'ln(x)*x^2', '2^x', 'x^x',
    'exp(x)/x', 'tan(x)', 'x^3 - 3x', 'sin(cos(x))', '1/x', 'abs(x)*x', 'e^(2x)']
  for (const text of cases) {
    it(`${text}: every step's assembled form equals the exact derivative at 20 points, and the first step is the whole f′`, () => {
      const p = parseFunction(text)
      if (!p.ok) throw new Error(text)
      const d = derivative(p.tree)
      if (!d.ok) throw new Error(text)
      const s = stepsOf(text)
      expect(s.length).toBeGreaterThan(0)
      for (const step of s) agree(step.assembledTree, step.resultTree)
      // The first step is about the whole function, so its result is f′ itself.
      agree(s[0].assembledTree, d.tree)
      expect(s[0].result).toBe(d.text)
    })
  }
})

describe('limits and errors', () => {
  it('derivative output is unchanged by this module', () => {
    const p = parseFunction('x^2')
    if (!p.ok) throw new Error('parse')
    const before = derivative(p.tree)
    derivationSteps(p.tree)
    expect(derivative(p.tree)).toEqual(before)
    expect(before.ok && before.text).toBe('2x')
  })
  it('a function that cannot be differentiated gives a message, not steps', () => {
    const p = parseFunction('x^2')
    if (!p.ok) throw new Error('parse')
    const bad = { type: 'call', name: 'gamma', args: [{ type: 'var', name: 'x' }] } as const
    const r = derivationSteps(bad)
    expect(r.ok).toBe(false)
    expect(r.ok === false && r.message).toMatch(/not supported/)
  })
  it('a long sum is cut at MAX_STEPS and says so', () => {
    const text = Array.from({ length: 40 }, (_, i) => `${i + 1}x^${i + 1}`).join(' + ')
    const p = parseFunction(text)
    if (!p.ok) throw new Error('parse')
    const r = derivationSteps(p.tree)
    expect(r.ok && r.steps.length).toBe(MAX_STEPS)
    expect(r.ok && r.truncated).toBe(true)
  })
})

describe('the page', () => {
  it('has a collapsible "How we got f′" panel, worked out only when open and when f changes', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync('src/explorer/view.ts', 'utf8')
    expect(src).toMatch(/<details id="explorer-how"/)
    expect(src).toMatch(/How we got f′/)
    expect(src).toMatch(/!details\.open \|\| !s\.tree \|\| stepsFor === s\.expression/)
    expect(src).not.toMatch(/<details id="explorer-how"[^>]* open/)
  })
})
