import { describe, it, expect } from 'vitest'
import { parseFunction } from '../../src/engine/expression.ts'
import { derivative } from '../../src/engine/derivative.ts'
import { tangentAt } from '../../src/engine/tangent.ts'
import { explainSlope, formatNumber, type Level } from '../../src/engine/explain.ts'
import { compile } from '../../src/lab/evaluate.ts'

function result(text: string, x0: number) {
  const f = parseFunction(text)
  if (!f.ok) throw new Error(f.message)
  const d = derivative(f.tree)
  if (!d.ok) throw new Error(d.message)
  const calc = compile(d.tree)
  return tangentAt(f.fn, (x) => calc({ x }), x0)
}
const LEVELS: Level[] = ['plain', 'slope', 'notation']
const all = (text: string, x0: number, level: Level) => {
  const e = explainSlope(result(text, x0), level)
  return `${e.title} ${e.lines.join(' ')}`
}

describe('explainSlope: the cases', () => {
  it('x^2 at 3 is increasing with f\'(3) = 6', () => {
    expect(all('x^2', 3, 'plain')).toMatch(/goes up/)
    expect(all('x^2', 3, 'slope')).toMatch(/slope here is 6/)
    expect(all('x^2', 3, 'slope')).toMatch(/increasing/)
    expect(all('x^2', 3, 'notation')).toContain("f'(3) = 6")
  })
  it('x^2 at -2 is decreasing with f\'(-2) = -4', () => {
    expect(all('x^2', -2, 'plain')).toMatch(/goes down/)
    expect(all('x^2', -2, 'slope')).toMatch(/decreasing/)
    expect(all('x^2', -2, 'notation')).toContain("f'(-2) = -4")
  })
  it('x^3 at 0 is flat and not a max or min, with x^3 as the example', () => {
    for (const level of LEVELS) {
      const t = all('x^3', 0, level)
      expect(t).toMatch(/flat|zero|horizontal/i)
      expect(t).toMatch(/not always a maximum or a minimum/)
      expect(t).toContain('x^3')
    }
  })
  it('abs(x) at 0 is a corner with no single slope', () => {
    for (const level of LEVELS) {
      const e = explainSlope(result('abs(x)', 0), level)
      expect(e.tone).toBe('none')
      expect(`${e.title} ${e.lines.join(' ')}`).toMatch(/corner|differentiable/)
      expect(e.lines.join(' ')).toMatch(/no tangent line is drawn/i)
    }
  })
  it('undefined and vertical say why no tangent is drawn', () => {
    expect(all('1/x', 0, 'slope')).toMatch(/no tangent line is drawn/i)
    expect(all('sqrt(x)', 0, 'slope')).toMatch(/vertical/)
  })
  it('gives 1 to 3 short sentences at every level', () => {
    for (const [t, x] of [['x^2', 3], ['x^2', -2], ['x^3', 0], ['abs(x)', 0], ['1/x', 0], ['sqrt(x)', 0]] as const) {
      for (const level of LEVELS) {
        const e = explainSlope(result(t, x), level)
        expect(e.lines.length).toBeGreaterThanOrEqual(1)
        expect(e.lines.length).toBeLessThanOrEqual(3)
        expect(e.title.length).toBeGreaterThan(0)
      }
    }
  })
})

describe('explainSlope agrees with the computed sign over many x', () => {
  for (const text of ['x^2', 'sin(x)', 'x^3 - 3x', 'exp(-x^2)', 'cos(2x)']) {
    it(text, () => {
      const f = parseFunction(text)
      if (!f.ok) throw new Error(f.message)
      const d = derivative(f.tree)
      if (!d.ok) throw new Error(d.message)
      const calc = compile(d.tree)
      for (let x = -6; x <= 6; x += 0.37) {
        const t = tangentAt(f.fn, (v) => calc({ x: v }), x)
        if (t.kind !== 'tangent') continue
        for (const level of LEVELS) {
          const e = explainSlope(t, level)
          if (Math.abs(t.slope) < 1e-9) expect(e.tone).toBe('flat')
          else if (t.slope > 0) expect(e.tone).toBe('up')
          else expect(e.tone).toBe('down')
        }
      }
    })
  }
})

describe('formatNumber', () => {
  it('rounds to 3 significant digits', () => {
    expect(formatNumber(6)).toBe('6')
    expect(formatNumber(-4)).toBe('-4')
    expect(formatNumber(1 / 3)).toBe('0.333')
    expect(formatNumber(12345.678)).toBe('12300')
  })
  it('shows 0 only for a true zero', () => {
    expect(formatNumber(0)).toBe('0')
    expect(formatNumber(1e-12)).toBe('0')
    expect(formatNumber(1e-5)).not.toBe('0')
    expect(formatNumber(-1e-8)).not.toBe('0')
  })
})
