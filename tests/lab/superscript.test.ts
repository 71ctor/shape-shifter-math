// Tests for powers written as superscripts: reading them, typing them and showing them.
import { describe, it, expect } from 'vitest'
import { fromSuperscripts, toSuperscripts, rewriteTyped } from '../../src/lab/superscript.ts'
import { parseFunction } from '../../src/engine/expression.ts'
import { formatText } from '../../src/engine/notation.ts'
import { derivative } from '../../src/engine/derivative.ts'

describe('reading superscripts', () => {
  it('turns superscript runs into ^ powers', () => {
    expect(fromSuperscripts('x²')).toBe('x^2')
    expect(fromSuperscripts('x⁻¹')).toBe('x^-1')
    expect(fromSuperscripts('x¹²+3x³')).toBe('x^12+3x^3')
    expect(fromSuperscripts('x^2')).toBe('x^2')
  })
  it('gives the same function as the ^ form', () => {
    for (const [a, b, x] of [['x²', 'x^2', 3], ['3x² - 2x + 1', '3x^2 - 2x + 1', 2], ['x⁻¹', 'x^-1', 4], ['exp(−x²)', 'exp(-x^2)', 1], ['x¹⁰', 'x^10', 2]] as const) {
      const pa = parseFunction(a)
      const pb = parseFunction(b)
      expect(pa.ok && pb.ok).toBe(true)
      if (pa.ok && pb.ok) expect(pa.fn(x)).toBeCloseTo(pb.fn(x), 12)
    }
  })
  it('keeps the derivative exact for a superscript input', () => {
    const p = parseFunction('x²')
    expect(p.ok).toBe(true)
    if (p.ok) expect(JSON.stringify(derivative(p.tree))).toBe(JSON.stringify(derivative((parseFunction('x^2') as { tree: never }).tree)))
  })
  it('runs no code', () => {
    expect(parseFunction('x²; alert(1)').ok).toBe(false)
  })
})

describe('showing superscripts', () => {
  it('rewrites whole number powers', () => {
    expect(toSuperscripts('x^2')).toBe('x²')
    expect(toSuperscripts('3x^2 - 2x + 1')).toBe('3x² - 2x + 1')
    expect(toSuperscripts('x^-1')).toBe('x⁻¹')
    expect(toSuperscripts('x^10')).toBe('x¹⁰')
  })
  it('leaves other powers as typed', () => {
    expect(toSuperscripts('x^0.5')).toBe('x^0.5')
    expect(toSuperscripts('x^(1/2)')).toBe('x^(1/2)')
    expect(toSuperscripts('2^x')).toBe('2^x')
  })
  it('formats text with a real superscript for any exponent', () => {
    expect(formatText('f(x) = x^2').html).toBe('f(x) = x<sup>2</sup>')
    expect(formatText('x^2').plain).toBe('x²')
    expect(formatText('x^n'.replace('n', '(1/2)')).html).toContain('<sup>')
    expect(formatText('x²').html).toBe('x<sup>2</sup>')
  })
})

describe('typing superscripts', () => {
  it('turns ^2 into ² at the caret', () => {
    expect(rewriteTyped('x^2', 3, '2')).toEqual({ value: 'x²', caret: 2 })
    expect(rewriteTyped('x^-1', 4, '1')).toEqual({ value: 'x⁻¹', caret: 3 })
  })
  it('lets a second digit join the power', () => {
    expect(rewriteTyped('x²0', 3, '0')).toEqual({ value: 'x²⁰', caret: 3 })
  })
  it('turns a power back when a dot follows, so x^0.5 can be typed', () => {
    expect(rewriteTyped('x⁰.', 3, '.')).toEqual({ value: 'x^0.', caret: 4 })
  })
  it('does not touch other typing', () => {
    expect(rewriteTyped('x+3', 3, '3')).toEqual({ value: 'x+3', caret: 3 })
  })
  it('converts a pasted formula', () => {
    expect(rewriteTyped('x^2+x^3', 7, null).value).toBe('x²+x³')
  })
})
