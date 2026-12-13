import { describe, it, expect } from 'vitest'
import { integrationModel, fmt } from '../src/explorer/integration.ts'

const base = { text: 'x^2', a: 0, b: 1, n: 4, rule: 'midpoint' as const }

describe('integration model text', () => {
  it('x^2 on [0, 1], midpoint, n = 4: approximate 0.328125, exact 1/3', () => {
    const m = integrationModel(base)
    if (!m.ok) throw new Error(m.message)
    expect(m.sumText).toBe('Approximate sum (midpoint rule, 4 rectangles): 0.328125')
    expect(m.exactText).toBe('Exact value, from the antiderivative: 0.333333')
    expect(m.antiderivativeText).toBe('∫ x² dx = 1/3 · x³ + C')
    expect(m.differenceText).toContain('0.005208')
  })
  it('the sum is always called approximate, and exact only with an antiderivative', () => {
    for (const text of ['x^2', 'sin(x)', 'tan(x)', 'x*exp(x)', 'sqrt(x)']) {
      const m = integrationModel({ ...base, text, a: 0.1, b: 1 })
      if (!m.ok) throw new Error(m.message)
      expect(m.sumText).toMatch(/^Approximate sum/)
      const known = ['x^2', 'sin(x)'].includes(text)
      expect(m.exactText.startsWith('Exact value, from the antiderivative')).toBe(known)
      if (!known) expect(m.exactText).toMatch(/not known/)
      expect(m.antiderivativeText === '').toBe(!known)
    }
  })
  it('∫ 2x dx gives x² + C', () => {
    const m = integrationModel({ ...base, text: '2x' })
    if (!m.ok) throw new Error(m.message)
    expect(m.antiderivativeText).toBe('∫ 2x dx = x² + C')
  })
  it('signed area: x on [-1, 1] is 0 and half the rectangles are below the axis', () => {
    const m = integrationModel({ ...base, text: 'x', a: -1, b: 1, n: 4 })
    if (!m.ok) throw new Error(m.message)
    expect(m.exactText).toBe('Exact value, from the antiderivative: 0')
    expect(m.below).toBe(2)
  })
  it('sin on [0, pi] has exact value 2', () => {
    const m = integrationModel({ ...base, text: 'sin(x)', b: Math.PI, n: 50 })
    if (!m.ok) throw new Error(m.message)
    expect(m.exactText).toBe('Exact value, from the antiderivative: 2')
  })
  it('undefined points and bad input give a message, not a number', () => {
    expect(integrationModel({ ...base, text: '1/x', rule: 'left' })).toEqual({ ok: false, message: expect.stringMatching(/not defined at x = 0/) })
    expect(integrationModel({ ...base, text: 'x +' }).ok).toBe(false)
    expect(integrationModel({ ...base, text: 'x + y' }).ok).toBe(false)
    expect(integrationModel({ ...base, a: 2, b: 1 }).ok).toBe(false)
    expect(integrationModel({ ...base, n: 0 }).ok).toBe(false)
  })
  it('formats numbers without float noise', () => {
    expect(fmt(0.1 + 0.2)).toBe('0.3')
    expect(fmt(-0.5)).toBe('−0.5')
    expect(fmt(1e-15)).toBe('0')
  })
})
