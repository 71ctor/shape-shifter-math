import { describe, it, expect, vi } from 'vitest'
import { throttleDecision, createAnnouncer, describeExplorer, describeStep, toFraction, ANNOUNCE_GAP_MS } from '../src/explorer/announce.ts'
import { describeIntegration, integrationModel, fmt } from '../src/explorer/integration.ts'
import { createExplorerState } from '../src/explorer/state.ts'
import { viewModel } from '../src/explorer/readout.ts'
import { exactIntegral, riemannSum } from '../src/engine/integrate.ts'
import { parseFunction } from '../src/engine/expression.ts'

describe('throttleDecision', () => {
  it('speaks at once when nothing was said yet or the gap has passed', () => {
    expect(throttleDecision(null, 1000)).toEqual({ now: true, waitMs: 0 })
    expect(throttleDecision(1000, 1000 + ANNOUNCE_GAP_MS)).toEqual({ now: true, waitMs: 0 })
  })
  it('waits for the rest of the gap otherwise, so at most four a second', () => {
    expect(throttleDecision(1000, 1100)).toEqual({ now: false, waitMs: ANNOUNCE_GAP_MS - 100 })
    expect(ANNOUNCE_GAP_MS).toBe(250)
  })
  it('a burst of 100 updates in one second speaks at most 5 times, and ends on the newest text', () => {
    vi.useFakeTimers()
    const el = { textContent: '' } as HTMLElement
    const spoken: string[] = []
    Object.defineProperty(el, 'textContent', { get: () => spoken[spoken.length - 1] ?? '', set: (v: string) => { spoken.push(v) } })
    const a = createAnnouncer(el, 250, () => Date.now())
    for (let i = 0; i < 100; i++) {
      a.say(`x = ${i}`)
      vi.advanceTimersByTime(10)
    }
    vi.advanceTimersByTime(300)
    expect(spoken.length).toBeLessThanOrEqual(5)
    expect(spoken[spoken.length - 1]).toBe('x = 99')
    vi.useRealTimers()
  })
})

describe('descriptions match the engine', () => {
  it('x^2 on [0, 1], n = 4, midpoint reads the sum 0.328125 and the exact 1/3', () => {
    const m = integrationModel({ text: 'x^2', a: 0, b: 1, n: 4, rule: 'midpoint' })
    if (!m.ok) throw new Error(m.message)
    expect(m.description).toBe('Area under f(x) = x² from x = 0 to x = 1, midpoint rule, 4 rectangles. Approximate sum 0.328125. Exact value 0.333333, which is 1/3, from the antiderivative.')
  })
  it('the numbers are exactly the engine results with the readout rounding', () => {
    for (const [text, a, b, n] of [['sin(x)', 0, 3, 7], ['x^3 - x', -1, 2, 5], ['exp(x)', 0, 1, 1]] as const) {
      const f = parseFunction(text)
      if (!f.ok) throw new Error(text)
      const sum = riemannSum(f.fn, a, b, n, 'left')
      if (!sum.ok) throw new Error(sum.message)
      const exact = exactIntegral(f.tree, a, b)!
      const d = describeIntegration({ text, a, b, n, rule: 'left' }, sum.sum, exact, 0)
      expect(d).toContain(`Approximate sum ${fmt(sum.sum)}.`)
      expect(d).toContain(`Exact value ${fmt(exact)}`)
    }
  })
  it('says when the exact value is not known, and counts negative rectangles', () => {
    const m = integrationModel({ text: 'sqrt(x) - 1', a: 0, b: 1, n: 2, rule: 'left' })
    if (!m.ok) throw new Error(m.message)
    expect(m.description).toContain('The exact value is not known')
    expect(m.description).toContain('2 rectangles are below the axis')
    const one = integrationModel({ text: 'x', a: 0, b: 1, n: 1, rule: 'left' })
    if (one.ok) expect(one.description).toContain('1 rectangle.')
  })
  it('the Explorer sentence gives x, f(x), the slope and its meaning', () => {
    const s = createExplorerState('x^2')
    s.setSelectedX(3)
    expect(describeExplorer(viewModel(s.getState(), 'slope'))).toBe('x = 3, f(x) = 9. Slope 6. Positive slope.')
  })
  it('the Explorer sentence at a corner says there is no slope and why', () => {
    const s = createExplorerState('abs(x)')
    s.setSelectedX(0)
    const text = describeExplorer(viewModel(s.getState(), 'slope'))
    expect(text).toMatch(/^x = 0, f\(x\) = 0\./)
    expect(text).toMatch(/corner|sharp/i)
  })
  it('the Learn step text has the number and the title', () => {
    expect(describeStep(2, 7, 'The formal idea')).toBe('Step 3 of 7: The formal idea')
  })
  it('toFraction finds simple fractions only', () => {
    expect(toFraction(0.333333)).toBe('1/3')
    expect(toFraction(-0.75)).toBe('−3/4')
    expect(toFraction(2)).toBeNull()
    expect(toFraction(Math.E - 1)).toBeNull()
    expect(toFraction(NaN)).toBeNull()
  })
})
