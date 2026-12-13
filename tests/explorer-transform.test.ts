import { describe, it, expect } from 'vitest'
import { TEMPLATES, getTemplate, defaultParams, buildExpression, transformText } from '../src/explorer/templates.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { derivative, toText } from '../src/engine/derivative.ts'

const BASES: Record<string, { f: (u: number) => number; d: (u: number) => number }> = {
  x2: { f: (u) => u * u, d: (u) => 2 * u },
  sin: { f: Math.sin, d: Math.cos },
  exp: { f: Math.exp, d: Math.exp },
  abs: { f: Math.abs, d: (u) => Math.sign(u) },
}

function parsed(text: string) {
  const r = parseFunction(text)
  if (!r.ok) throw new Error(`${text}: ${r.message}`)
  return r
}
function derivFn(text: string): (x: number) => number {
  const r = parsed(text)
  const d = derivative(r.tree)
  if (!d.ok) throw new Error(d.message)
  return parseFunctionFromText(toText(d.tree))
}
function parseFunctionFromText(t: string) { return parsed(t).fn }

describe('transformation templates', () => {
  it('one template for each base function, with a ghost base', () => {
    const ids = TEMPLATES.filter((t) => t.base).map((t) => t.base)
    expect(ids).toEqual(['x^2', 'sin(x)', 'exp(x)', 'abs(x)'])
  })

  it('x^2 with a = 2, b = 1, h = 3, k = 1 is 2(x - 3)^2 + 1 with derivative 4(x - 3)', () => {
    const text = transformText('x2', { a: 2, b: 1, h: 3, k: 1 })
    expect(text).toBe('2(x - 3)^2 + 1')
    const f = parsed(text).fn
    const d = derivFn(text)
    for (const x of [-4, 0, 1.5, 3, 7]) {
      expect(f(x)).toBeCloseTo(2 * (x - 3) ** 2 + 1, 9)
      expect(d(x)).toBeCloseTo(4 * (x - 3), 9)
    }
  })

  it('sin with a = 1, b = 2 has derivative 2cos(2x)', () => {
    const text = transformText('sin', { a: 1, b: 2, h: 0, k: 0 })
    expect(text).toBe('sin(2x)')
    const d = derivFn(text)
    for (const x of [-2, 0, 0.7, 3]) expect(d(x)).toBeCloseTo(2 * Math.cos(2 * x), 9)
  })

  it('curve and derivative follow the chain rule for every base and many values', () => {
    const values = [-2.5, -1, 0.5, 1, 2]
    for (const id of Object.keys(BASES)) {
      for (const a of [1, -1, 2.5]) for (const b of [-2, 0.5, 1, 3]) for (const h of [-1.5, 0, 2]) for (const k of [-3, 0, 1.2]) {
        const text = transformText(id, { a, b, h, k })
        const f = parsed(text).fn
        const d = derivFn(text)
        for (const x of values) {
          const u = b * (x - h)
          if (id === 'abs' && Math.abs(u) < 1e-9) continue // corner
          expect(f(x), `${id} ${text} f(${x})`).toBeCloseTo(a * BASES[id].f(u) + k, 6)
          expect(d(x), `${id} ${text} f'(${x})`).toBeCloseTo(a * b * BASES[id].d(u), 5)
        }
      }
    }
  })

  it('writes tidy text', () => {
    expect(transformText('x2', { a: 1, b: 1, h: 0, k: 0 })).toBe('x^2')
    expect(transformText('x2', { a: -1, b: 1, h: -2, k: 0 })).toBe('-(x + 2)^2')
    expect(transformText('sin', { a: 1, b: -1, h: 0, k: 0 })).toBe('sin(-x)')
    expect(transformText('abs', { a: 1, b: 1, h: 2, k: -1 })).toBe('abs(x - 2) - 1')
  })

  it('b = 0 gives a clear message, not a graph', () => {
    const t = getTemplate('transform-sin')!
    expect(t.problem!({ ...defaultParams(t), b: 0 })).toMatch(/b = 0/)
    expect(t.problem!({ ...defaultParams(t), b: 0.04 })).toBeNull()
    expect(t.problem!({ ...defaultParams(t), b: 0.00001 })).toMatch(/b = 0/)
  })

  it('each slider has a one line help that matches its value', () => {
    const t = getTemplate('transform-x2')!
    const help = (n: string, v: number) => t.params.find((p) => p.name === n)!.help!(v)
    expect(help('h', 3)).toBe('h moves the graph right by 3.')
    expect(help('h', -2)).toBe('h moves the graph left by 2.')
    expect(help('k', 1)).toBe('k moves the graph up by 1.')
    expect(help('k', -1)).toBe('k moves the graph down by 1.')
    expect(help('a', -2)).toMatch(/flips it upside down/)
    expect(help('b', -1)).toMatch(/left to right/)
    expect(help('h', 0)).toBe('h moves the graph nowhere.')
  })

  it('defaults give the base function itself', () => {
    for (const t of TEMPLATES.filter((t) => t.base)) {
      const text = buildExpression(t, defaultParams(t))
      const f = parsed(text).fn
      const base = parsed(t.base!).fn
      for (const x of [-2, -0.5, 1, 3]) expect(f(x)).toBeCloseTo(base(x), 12)
    }
  })
})
