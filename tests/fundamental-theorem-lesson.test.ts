import { describe, it, expect } from 'vitest'
import { fundamentalTheorem as lesson } from '../src/content/concepts/fundamental-theorem.ts'
import { CONCEPTS, getConcept } from '../src/content/index.ts'
import { validateConcept, CATALOG_IDS, STEP_KEYS } from '../src/content/schema.ts'
import { lessonSteps } from '../src/explorer/learn.ts'
import { expectedOf, checkAnswer, startPractice, submit, next, score } from '../src/explorer/practice.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { riemannSum, exactIntegral } from '../src/engine/integrate.ts'

const known = [...CATALOG_IDS, ...CONCEPTS.map((c) => c.id)]
const f = (t: string) => { const p = parseFunction(t); if (!p.ok) throw new Error(t); return p }

describe('the Fundamental Theorem lesson', () => {
  it('is listed, validates, and has 7 steps and 3 exercises', () => {
    expect(getConcept('fundamental-theorem')).toBe(lesson)
    expect(validateConcept(lesson, known)).toEqual({ ok: true })
    expect(lessonSteps(lesson).map((s) => s.key)).toEqual([...STEP_KEYS])
    expect(lesson.exercises.length).toBe(3)
  })
  it('the worked example sum is what the engine finds, and the exact area is 9', () => {
    const e = lesson.workedExamples[0]
    if (e.kind !== 'area') throw new Error('area example expected')
    const r = riemannSum(f(e.expression).fn, e.a, e.b, e.n, e.rule)
    expect(r.ok && r.sum).toBeCloseTo(e.sum, 12)
    expect(exactIntegral(f('x^2').tree, 0, 3)).toBeCloseTo(9, 12)
  })
  it('each stored answer equals what the engine finds', () => {
    for (const e of lesson.exercises) {
      const x = expectedOf(e)
      expect(x.kind).toBe('value')
      if (x.kind === 'value') expect(x.value).toBeCloseTo(e.answer, 10)
    }
  })
  it('the slope of the area function is f: a numerical check of Part 1', () => {
    const p = f('x^2')
    const A = (x: number) => exactIntegral(p.tree, 0, x)
    for (const x of [0.5, 1, 2, 2.7]) {
      const h = 1e-5
      expect((A(x + h) - A(x - h)) / (2 * h)).toBeCloseTo(x * x, 5)
    }
  })
  it('accepts right answers and rejects wrong ones, and a full round scores 3', () => {
    expect(checkAnswer(lesson, 0, '8')).toMatchObject({ ok: true, correct: true })
    expect(checkAnswer(lesson, 0, '6')).toMatchObject({ ok: true, correct: false })
    expect(checkAnswer(lesson, 2, '1')).toMatchObject({ correct: true })
    let s = startPractice(lesson)
    for (const a of ['8', '8', '1']) s = next(lesson, submit(lesson, s, a))
    expect(s.phase).toBe('done')
    expect(score(s)).toBe(3)
  })
})
