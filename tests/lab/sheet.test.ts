// Tests for reading all Graph Lab rows together (src/lab/sheet.ts):
// sliders, constants, user functions and cycles.
import { describe, it, expect } from 'vitest'
import { analyzeSheet, type Sheet, type Slider } from '../../src/lab/sheet.ts'

const sheet = (texts: string[], sliders: Record<string, Slider> = {}) =>
  analyzeSheet(texts.map((text, i) => ({ id: String(i), text })), sliders)
const fnOf = (s: Sheet, id: string) => {
  const r = s.rows.get(id)!
  if (r.kind !== 'explicit') throw new Error(`row ${id} is ${r.kind}: ${JSON.stringify(r)}`)
  return r.fn
}

describe('analyzeSheet', () => {
  it('makes sliders for unknown letters, in order of first use', () => {
    const s = sheet(['y = a x + b'])
    expect(s.sliderLetters).toEqual(['a', 'b'])
    expect(s.sliderHost.get('a')).toBe('0')
    expect(fnOf(s, '0')(2)).toBe(3) // a = b = 1 by default
  })

  it('uses the slider values', () => {
    expect(fnOf(sheet(['y = k'], { k: { value: 2, min: -10, max: 10 } }), '0')(0)).toBe(2)
  })

  it('reads constants in any order, and they replace sliders', () => {
    const s = sheet(['y = b x', 'b = 2a', 'a = 3'])
    expect(s.sliderLetters).toEqual([])
    expect(s.rows.get('2')).toEqual({ kind: 'constant', name: 'a', value: 3 })
    expect(s.rows.get('1')).toEqual({ kind: 'constant', name: 'b', value: 6 })
    expect(fnOf(s, '0')(1)).toBe(6)
  })

  it('calls user functions, which are also plotted', () => {
    const s = sheet(['g(x) = x^2', 'y = g(x - 1)'])
    expect(fnOf(s, '1')(3)).toBe(4)
    expect(fnOf(s, '0')(3)).toBe(9)
  })

  it('reports cycles instead of hanging', () => {
    expect(sheet(['a = a + 1']).rows.get('0')).toMatchObject({ kind: 'error', message: 'a uses itself' })
    const s = sheet(['a = b', 'b = a'])
    expect(s.rows.get('0')!.kind).toBe('error')
    expect(s.rows.get('1')!.kind).toBe('error')
    expect(sheet(['f(x) = f(x)']).rows.get('0')).toMatchObject({ kind: 'error', message: 'f uses itself' })
  })

  it('explains reserved letters', () => {
    expect(sheet(['y = t']).rows.get('0')).toMatchObject({ kind: 'error', message: expect.stringContaining('t is only used') })
  })

  it('keeps the Stage 1 messages and empty rows', () => {
    expect(sheet(['']).rows.get('0')).toEqual({ kind: 'empty' })
    expect(sheet(['x^2 + y^2 = 25']).rows.get('0')).toMatchObject({ kind: 'error' })
    expect(sheet(['sin(']).rows.get('0')).toMatchObject({ kind: 'error' })
  })
})
