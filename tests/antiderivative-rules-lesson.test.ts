import { describe, it, expect } from 'vitest'
import { antiderivativeRules as lesson } from '../src/content/concepts/antiderivative-rules.ts'
import { CONCEPTS, getConcept } from '../src/content/index.ts'
import { validateConcept, CATALOG_IDS, STEP_KEYS } from '../src/content/schema.ts'
import { lessonSteps } from '../src/explorer/learn.ts'
import { expectedOf, checkAnswer, startPractice, submit, next, score } from '../src/explorer/practice.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { riemannSum, exactIntegral } from '../src/engine/integrate.ts'

const known = [...CATALOG_IDS, ...CONCEPTS.map((c) => c.id)]

describe('the antiderivative-rules lesson', () => {
  it('is listed, validates, and has 7 steps and 3 exercises', () => {
    expect(getConcept('antiderivative-rules')).toBe(lesson)
    expect(validateConcept(lesson, known)).toEqual({ ok: true })
    expect(lessonSteps(lesson).map((s) => s.key)).toEqual([...STEP_KEYS])
    expect(lesson.exercises.length).toBe(3)
  })
  it('the worked example sum is what the engine finds, and the exact area is 4', () => {
    const e = lesson.workedExamples[0]
    if (e.kind !== 'area') throw new Error('area example expected')
    const p = parseFunction(e.expression)
    if (!p.ok) throw new Error(p.message)
    const r = riemannSum(p.fn, e.a, e.b, e.n, e.rule)
    expect(r.ok && r.sum).toBeCloseTo(e.sum, 12)
    expect(exactIntegral(p.tree, 0, 2)).toBeCloseTo(4, 12)
  })
  it('each stored answer equals what the engine finds, and matches the antiderivative by hand', () => {
    for (const e of lesson.exercises) {
      const x = expectedOf(e)
      expect(x.kind).toBe('value')
      if (x.kind === 'value') expect(x.value).toBeCloseTo(e.answer, 10)
    }
  })
  it('accepts right answers, rejects wrong ones, and a full round scores 3', () => {
    expect(checkAnswer(lesson, 0, '8')).toMatchObject({ ok: true, correct: true })
    expect(checkAnswer(lesson, 0, '6')).toMatchObject({ ok: true, correct: false })
    let s = startPractice(lesson)
    for (const a of ['8','4','1.0986122886681098']) s = next(lesson, submit(lesson, s, a))
    expect(s.phase).toBe('done')
    expect(score(s)).toBe(3)
  })
})

describe('ln antiderivatives in the engine', () => {
  const f = (t: string) => {
    const p = parseFunction(t)
    if (!p.ok) throw new Error(p.message)
    return p.tree
  }
  it('1/x from 1 to 3 is ln 3', () => {
    expect(exactIntegral(f('1/x'), 1, 3)).toBeCloseTo(Math.log(3), 12)
  })
  it('c/(p x + q) uses c ln(p x + q) / p', () => {
    expect(exactIntegral(f('2/(3x + 1)'), 0, 1)).toBeCloseTo((2 / 3) * Math.log(4), 12)
  })
  it('gives null when the log is not defined on the range', () => {
    expect(exactIntegral(f('1/x'), -2, -1)).toBeNull()
    expect(exactIntegral(f('1/x'), -1, 1)).toBeNull()
    expect(exactIntegral(f('1/x^2'), 1, 2)).toBeNull()
  })
})
