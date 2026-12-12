import { describe, it, expect } from 'vitest'
import { formatText, formatTree, escapeHtml } from '../../src/engine/notation.ts'
import { parseFunction } from '../../src/engine/expression.ts'
import { compile } from '../../src/lab/evaluate.ts'
import { parseRow } from '../../src/lab/parse.ts'

const plain = (t: string) => formatText(t).plain
const html = (t: string) => formatText(t).html

describe('readable maths', () => {
  it('3*x^2-2*x+1 shows as 3x² − 2x + 1', () => {
    expect(plain('3*x^2-2*x+1')).toBe('3x² − 2x + 1')
    expect(html('3*x^2-2*x+1')).toBe('3x<sup>2</sup> − 2x + 1')
  })
  it('x^(1/3) shows a clear power', () => {
    expect(html('x^(1/3)')).toBe('x<sup>1/3</sup>')
    expect(plain('x^(1/3)')).toBe('x^(1/3)')
  })
  it('sin(x)^2 and sin(x^2) look different', () => {
    expect(plain('sin(x)^2')).toBe('sin(x)²')
    expect(plain('sin(x^2)')).toBe('sin(x²)')
    expect(html('sin(x)^2')).not.toBe(html('sin(x^2)'))
  })
  it('sqrt, pi, abs, negative and larger powers', () => {
    expect(plain('sqrt(x)')).toBe('√(x)')
    expect(plain('2*pi*x')).toBe('2π·x')
    expect(plain('abs(x)')).toBe('|x|')
    expect(plain('x^-2')).toBe('x⁻²')
    expect(plain('x^12')).toBe('x¹²')
    expect(plain('e^x')).toBe('e^x')
    expect(plain('2*(x+1)')).toBe('2(x + 1)')
    expect(plain('x*x')).toBe('x·x')
    expect(plain('2*3')).toBe('2·3')
  })
  it('keeps f(x) = and y =', () => {
    expect(plain('f(x) = x^2')).toBe('f(x) = x²')
    expect(plain('y = 6x - 9')).toBe('y = 6x − 9')
  })
})

describe('formatting does not change the meaning', () => {
  it('-x^2 and (-x)^2 differ', () => {
    expect(plain('-x^2')).toBe('−x²')
    expect(plain('(-x)^2')).toBe('(−x)²')
  })
  it('brackets where precedence needs them', () => {
    expect(plain('(x+1)*(x-1)')).toBe('(x + 1)·(x − 1)')
    expect(plain('x-(x-1)')).toBe('x − (x − 1)')
    expect(plain('x/(2x)')).toBe('x/(2x)')
    expect(plain('(x/2)*x')).toBe('x/2·x')
    expect(plain('x/(x/2)')).toBe('x/(x/2)')
    expect(plain('(x^2)^3')).toBe('(x²)³')
    expect(plain('x-(-2)')).toBe('x − (−2)')
    expect(plain('(x+1)^2')).toBe('(x + 1)²')
  })
  // Turn the plain text back into parser text and compare values: a check that no bracket was lost.
  const back = (s: string) => s.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => `^(${[...m].map((c) => (c === '⁻' ? '-' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))).join('')})`)
    .replace(/−/g, '-').replace(/·/g, '*').replace(/π/g, 'pi').replace(/√/g, 'sqrt')
  const cases = ['3*x^2-2*x+1', '-x^2', '(-x)^2', 'x-(x-1)', 'x/(2x)', '(x/2)*x', 'x/(x/2)', '(x^2)^3', 'sin(x)^2', 'sin(x^2)', '2*(x+1)', 'x^(1/3)', '-(x+1)', 'x*-2', '2^-x', '2^(x+1)', '(x+1)/(x-1)', 'sqrt(x^2+1)', '-(-x)', 'x^x^2', '(2x)^2', '3/x*2', 'exp(-x^2)']
  for (const t of cases) {
    it(`${t} means the same after formatting`, () => {
      const a = parseRow(t)
      const b = parseRow(back(plain(t)))
      expect(b.ok, `${t} -> ${plain(t)}`).toBe(true)
      if (!a.ok || !b.ok) return
      const fa = compile(a.relation.left)
      const fb = compile(b.relation.left)
      for (const x of [0.3, 1.7, 2.9, -0.6]) {
        const va = fa({ x })
        if (Number.isFinite(va)) expect(fb({ x }), `${t} at ${x}: ${plain(t)}`).toBeCloseTo(va, 9)
      }
    })
  }
})

describe('no HTML can get in', () => {
  it('x<script> and friends come out escaped', () => {
    for (const bad of ['x<script>alert(1)</script>', '<img src=x onerror=alert(1)>', 'x" onmouseover="a', "y = <b>x</b>", 'f(x) = </sup><script>']) {
      const out = formatText(bad).html
      expect(out, bad).not.toMatch(/<(?!\/?sup>)/)
      expect(out).not.toContain('"')
    }
  })
  it('the only tag ever written is sup', () => {
    const p = parseFunction('x^2 + sin(x^x)')
    if (!p.ok) throw new Error('parse')
    expect(formatTree(p.tree).html.replace(/<\/?sup>/g, '')).not.toContain('<')
    expect(escapeHtml('<a b="c">&\'')).toBe('&lt;a b=&quot;c&quot;&gt;&amp;&#39;')
  })
})
