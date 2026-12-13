import { describe, it, expect } from 'vitest'
import { validateConcept, CATALOG_IDS } from '../src/content/schema.ts'
import { optimisation } from '../src/content/concepts/optimisation.ts'
import { CONCEPTS } from '../src/content/index.ts'
import { optimum } from '../src/engine/optimum.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { derivative } from '../src/engine/derivative.ts'
import { tangentAt } from '../src/engine/tangent.ts'
import { compile } from '../src/lab/evaluate.ts'
import { lessonSteps } from '../src/explorer/learn.ts'
import { expectedOf, startPractice, submit, next, scoreLine } from '../src/explorer/practice.ts'
import { worldToScreen } from '../src/graph.ts'

function both(text: string) {
  const f = parseFunction(text)
  if (!f.ok) throw new Error(f.message)
  const d = derivative(f.tree)
  if (!d.ok) throw new Error(d.message)
  const calc = compile(d.tree)
  return { f: f.fn, fp: (x: number) => calc({ x }) }
}

describe('optimum', () => {
  it('box from a 20 by 20 sheet: x = 10/3, V about 592.59', () => {
    const { f, fp } = both('x*(20 - 2x)^2')
    const best = optimum(f, fp, 0, 10, 'max')!
    expect(best.x).toBeCloseTo(10 / 3, 6)
    expect(best.value).toBeCloseTo(592.5926, 3)
  })
  it('x + 1/x for x > 0: smallest value 2 at x = 1', () => {
    const { f, fp } = both('x + 1/x')
    const best = optimum(f, fp, 0.01, 50, 'min')!
    expect(best.x).toBeCloseTo(1, 6)
    expect(best.value).toBeCloseTo(2, 9)
  })
  it('a flat point is not a best value, and an end that is better gives null', () => {
    const cube = both('x^3')
    expect(optimum(cube.f, cube.fp, -2, 2, 'max')).toBeNull()
    const s = both('x^3 - 3x')
    expect(optimum(s.f, s.fp, -3, 3, 'max')).toBeNull() // f(3) = 18 beats the local maximum 2
  })
})

describe('optimisation lesson', () => {
  it('passes the schema and is in the picker', () => {
    expect(validateConcept(optimisation, [...CATALOG_IDS])).toEqual({ ok: true })
    expect(CONCEPTS).toContain(optimisation)
    expect(lessonSteps(optimisation).length).toBe(7)
  })
  it('worked examples have slope 0 at x0 and state the engine tangent line', () => {
    for (const e of optimisation.workedExamples) {
      if (e.kind === 'area' || e.kind === 'limit') throw new Error('slope example expected')
      const { f, fp } = both(e.expression)
      const t = tangentAt(f, fp, e.x0)
      expect(t.kind === 'tangent' && t.slope).toBeCloseTo(0, 9)
      expect(t.kind === 'tangent' && t.line.text).toBe(e.line)
    }
  })
  it('every exercise answer matches the engine and the lesson runs to a full score', () => {
    expect(optimisation.exercises.length).toBe(3)
    let s = startPractice(optimisation)
    for (const e of optimisation.exercises) {
      const expected = expectedOf(e)
      expect(expected.kind === 'value' && expected.value).toBeCloseTo(e.answer, 5)
      s = next(optimisation, submit(optimisation, s, String(e.answer)))
    }
    expect(scoreLine(s)).toBe('You got 3 of 3 right on the first try.')
  })
  it('a graph window puts a large value on screen', () => {
    const p = worldToScreen({ cx: 5, cy: 300, half: 6, halfY: 350 }, 10 / 3, 592.59, 800, 450)
    expect(p.y).toBeGreaterThan(0)
    expect(p.y).toBeLessThan(450)
  })
})
