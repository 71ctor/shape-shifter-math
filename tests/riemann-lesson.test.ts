import { describe, it, expect } from 'vitest'
import { riemannSum as lesson } from '../src/content/concepts/riemann-sum.ts'
import { derivative as derivativeLesson } from '../src/content/concepts/derivative.ts'
import { CONCEPTS, getConcept } from '../src/content/index.ts'
import { validateConcept, CATALOG_IDS, STEP_KEYS } from '../src/content/schema.ts'
import { lessonSteps } from '../src/explorer/learn.ts'
import { expectedOf, checkAnswer, startPractice, submit, next, score } from '../src/explorer/practice.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { riemannSum, exactIntegral } from '../src/engine/integrate.ts'

const known = [...CATALOG_IDS, ...CONCEPTS.map((c) => c.id)]

describe('the Riemann sum lesson', () => {
  it('is listed and validates, and so does the derivative lesson', () => {
    expect(getConcept('riemann-sum')).toBe(lesson)
    expect(CONCEPTS.length).toBe(10)
    expect(validateConcept(lesson, known)).toEqual({ ok: true })
    expect(validateConcept(derivativeLesson, known)).toEqual({ ok: true })
  })
  it('its prerequisite points at the derivative concept, and a wrong one fails', () => {
    expect(lesson.prerequisites).toEqual(['derivative'])
    expect(getConcept(lesson.prerequisites[0])).toBe(derivativeLesson)
    expect(validateConcept({ ...lesson, prerequisites: ['nope'] }, known)).toMatchObject({ ok: false })
  })
  it('has 7 steps and 3 exercises, and the schema rejects a bad area setup', () => {
    expect(lessonSteps(lesson).map((s) => s.key)).toEqual([...STEP_KEYS])
    expect(lesson.exercises.length).toBe(3)
    expect(validateConcept({ ...lesson, visualisation: { ...lesson.visualisation, n: 0 } }, known)).toMatchObject({ ok: false })
    expect(validateConcept({ ...lesson, visualisation: { ...lesson.visualisation, rule: 'top' } }, known)).toMatchObject({ ok: false })
    expect(validateConcept({ ...lesson, visualisation: { ...lesson.visualisation, a: 2, b: 1 } }, known)).toMatchObject({ ok: false })
  })
  it('every step shows an area scene', () => {
    for (const s of lessonSteps(lesson)) expect(s.scene.kind, s.key).toBe('area')
  })
})

describe('the maths of the lesson', () => {
  const f = (t: string) => { const p = parseFunction(t); if (!p.ok) throw new Error(t); return p }
  it('x^2 on [0,1], midpoint n=4 is 0.328125 and the exact area is 1/3', () => {
    const p = f('x^2')
    const r = riemannSum(p.fn, 0, 1, 4, 'midpoint')
    expect(r.ok && r.sum).toBeCloseTo(0.328125, 12)
    expect(exactIntegral(p.tree, 0, 1)).toBeCloseTo(1 / 3, 12)
  })
  it('sin on [0, pi] has exact area 2', () => {
    expect(exactIntegral(f('sin(x)').tree, 0, Math.PI)).toBeCloseTo(2, 12)
  })
  it('the worked example sum is what the engine finds', () => {
    const e = lesson.workedExamples[0]
    if (e.kind !== 'area') throw new Error('area example expected')
    const r = riemannSum(f(e.expression).fn, e.a, e.b, e.n, e.rule)
    expect(r.ok && r.sum).toBeCloseTo(e.sum, 12)
  })
  it('each expected answer comes from the engine and equals the stored one', () => {
    for (const e of lesson.exercises) {
      const x = expectedOf(e)
      expect(x.kind).toBe('value')
      if (x.kind === 'value') expect(x.value).toBeCloseTo(e.answer, 12)
    }
  })
})

describe('practising the Riemann lesson', () => {
  it('accepts fractions and exact values, and rejects wrong ones', () => {
    expect(checkAnswer(lesson, 0, '0.328125')).toMatchObject({ ok: true, correct: true })
    expect(checkAnswer(lesson, 0, '21/64')).toMatchObject({ ok: true, correct: true })
    expect(checkAnswer(lesson, 0, '1/3')).toMatchObject({ ok: true, correct: false })
    expect(checkAnswer(lesson, 1, '3/2')).toMatchObject({ correct: true })
    expect(checkAnswer(lesson, 2, '2')).toMatchObject({ correct: true })
    expect(checkAnswer(lesson, 2, '1.9')).toMatchObject({ correct: false })
  })
  it('a full round scores', () => {
    let s = startPractice(lesson)
    for (const a of ['0.328125', '1.5', '2']) s = next(lesson, submit(lesson, s, a))
    expect(s.phase).toBe('done')
    expect(score(s)).toBe(3)
  })
})
