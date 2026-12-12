import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { createCompare, compareAt, compareSentence } from '../src/explorer/compare.ts'
import { createExplorerState } from '../src/explorer/state.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { derivative } from '../src/engine/derivative.ts'

describe('the g store', () => {
  it('starts empty, takes a function and gives g and g′ at x', () => {
    const g = createCompare()
    expect(g.getState().fn).toBeNull()
    g.setExpression('x^3')
    expect(g.getState().text).toBe('x^3')
    const v = compareAt(g.getState(), 2)
    expect(v.gx).toBeCloseTo(8, 12)
    expect(v.gSlope).toBeCloseTo(12, 12)
  })
  it('empty text hides g, and invalid text keeps the last valid g and shows the error', () => {
    const g = createCompare()
    g.setExpression('x^3')
    g.setExpression('x^')
    expect(g.getState().error).not.toBe('')
    expect(g.getState().text).toBe('x^3')
    expect(g.getState().fn).not.toBeNull()
    g.setExpression('   ')
    expect(g.getState()).toMatchObject({ text: '', error: '', fn: null, derivativeFn: null })
    expect(compareAt(g.getState(), 1)).toEqual({ gx: NaN, gSlope: NaN })
  })
  it('g that cannot be differentiated still has values and a reason', () => {
    const g = createCompare({ derive: () => ({ ok: false, message: 'no rule' }) as never })
    g.setExpression('x^2')
    expect(g.getState().derivativeError).toBe('no rule')
    const v = compareAt(g.getState(), 2)
    expect(v.gx).toBe(4)
    expect(v.gSlope).toBeNaN()
  })
})

describe('separate from f', () => {
  it('changing g does not re-derive f, and moving the point re-derives neither', () => {
    let fDerivations = 0
    let gDerivations = 0
    const f = createExplorerState('x^2', { derive: (t) => { fDerivations++; return derivative(t) } })
    const g = createCompare({ derive: (t) => { gDerivations++; return derivative(t) } })
    expect([fDerivations, gDerivations]).toEqual([1, 0])
    g.setExpression('x^3')
    g.setExpression('sin(x)')
    expect([fDerivations, gDerivations]).toEqual([1, 2])
    for (const x of [0, 0.5, 1, 2, -3]) { f.setSelectedX(x); compareAt(g.getState(), x) }
    expect([fDerivations, gDerivations]).toEqual([1, 2])
    f.setExpression('x^4')
    expect([fDerivations, gDerivations]).toEqual([2, 2])
  })
})

describe('the comparison sentence follows f′ − g′', () => {
  const at = (ft: string, gt: string, x: number) => {
    const slope = (t: string) => { const p = parseFunction(t); if (!p.ok) throw new Error(t); const d = derivative(p.tree); if (!d.ok) throw new Error(t); const g = createCompare(); g.setExpression(t); return compareAt(g.getState(), x).gSlope }
    return { f: slope(ft), g: slope(gt) }
  }
  it('f = x², g = x³ at x = 2: f′ = 4, g′ = 12, so g rises faster', () => {
    const { f, g } = at('x^2', 'x^3', 2)
    expect([f, g]).toEqual([4, 12])
    expect(compareSentence(f, g)).toBe('g is rising faster than f here.')
  })
  it('at x = 0.5: f′ = 1, g′ = 0.75, so f rises faster', () => {
    const { f, g } = at('x^2', 'x^3', 0.5)
    expect([f, g]).toEqual([1, 0.75])
    expect(compareSentence(f, g)).toBe('f is rising faster than g here.')
  })
  it('both falling: the steeper fall is faster', () => {
    expect(compareSentence(-5, -2)).toBe('f is falling faster than g here.')
    expect(compareSentence(-2, -5)).toBe('g is falling faster than f here.')
  })
  it('mixed signs and flat', () => {
    expect(compareSentence(3, -1)).toBe('f is rising while g is falling here.')
    expect(compareSentence(-1, 3)).toBe('f is falling while g is rising here.')
    expect(compareSentence(0, 2)).toBe('f is flat while g is rising here.')
    expect(compareSentence(-2, 0)).toBe('f is falling while g is flat here.')
  })
  it('equal slopes, and slopes that do not exist', () => {
    expect(compareSentence(2, 2)).toBe('f and g have the same slope here.')
    expect(compareSentence(1e6, 1e6 + 1e-4)).toBe('f and g have the same slope here.')
    expect(compareSentence(NaN, 1)).toMatch(/f has no slope/)
    expect(compareSentence(1, NaN)).toMatch(/g has no slope/)
    expect(compareSentence(NaN, NaN)).toMatch(/Neither/)
  })
  it('the sentence agrees with the sign of f′ − g′ over a sweep', () => {
    for (let fs = -5; fs <= 5; fs += 0.5) {
      for (let gs = -5; gs <= 5; gs += 0.5) {
        const t = compareSentence(fs, gs)
        if (fs === gs) expect(t).toMatch(/same slope/)
        else if (fs > 0 && gs > 0) expect(t.startsWith(fs > gs ? 'f is rising faster' : 'g is rising faster')).toBe(true)
        else if (fs < 0 && gs < 0) expect(t.startsWith(fs < gs ? 'f is falling faster' : 'g is falling faster')).toBe(true)
        else expect(t).toMatch(/while/)
      }
    }
  })
})

describe('the page draws g apart from f', () => {
  const src = readFileSync('src/explorer/view.ts', 'utf8')
  it('uses a dashed line and a triangle marker, and hides g parts when g is empty', () => {
    expect(src).toMatch(/shape: 'triangle'/)
    expect(src).toMatch(/color: c\.derivative, width: 2\.5, dashed: true/)
    expect(src).toMatch(/#explorer-g-readout'\)\.hidden = !g\.fn/)
    expect(src).toMatch(/#explorer-g-legend'\)\.hidden = !g\.fn/)
  })
})
