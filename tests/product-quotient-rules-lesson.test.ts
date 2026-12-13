import { describe, it, expect } from 'vitest'
import { productQuotientRules as lesson } from '../src/content/concepts/product-quotient-rules.ts'
import { CONCEPTS, getConcept } from '../src/content/index.ts'
import { validateConcept, CATALOG_IDS, STEP_KEYS } from '../src/content/schema.ts'
import { lessonSteps } from '../src/explorer/learn.ts'
import { expectedOf, checkAnswer, startPractice, submit, next, score } from '../src/explorer/practice.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { derivative } from '../src/engine/derivative.ts'
import { tangentAt } from '../src/engine/tangent.ts'
import { compile } from '../src/lab/evaluate.ts'

const known = [...CATALOG_IDS, ...CONCEPTS.map((c) => c.id)]

function both(text: string) {
  const f = parseFunction(text)
  if (!f.ok) throw new Error(f.message)
  const d = derivative(f.tree)
  if (!d.ok) throw new Error(d.message)
  const calc = compile(d.tree)
  return { f: f.fn, fp: (x: number) => calc({ x }) }
}

describe('the product-quotient-rules lesson', () => {
  it('is listed, validates, and has 7 steps and 3 exercises', () => {
    expect(getConcept('product-quotient-rules')).toBe(lesson)
    expect(validateConcept(lesson, known)).toEqual({ ok: true })
    expect(lessonSteps(lesson).map((s) => s.key)).toEqual([...STEP_KEYS])
    expect(lesson.exercises.length).toBe(3)
  })
  it('worked examples state the slope and tangent line the engine finds', () => {
    for (const e of lesson.workedExamples) {
      if (e.kind === 'area' || e.kind === 'limit') throw new Error('slope example expected')
      const { f, fp } = both(e.expression)
      const t = tangentAt(f, fp, e.x0)
      expect(t.kind).toBe('tangent')
      if (t.kind === 'tangent') {
        expect(t.slope).toBeCloseTo(e.slope, 9)
        expect(t.line.text).toBe(e.line)
      }
    }
  })
  it('each stored answer equals what the engine finds', () => {
    for (const e of lesson.exercises) {
      const x = expectedOf(e)
      expect(x.kind).toBe('slope')
      if (x.kind === 'slope') expect(x.slope).toBeCloseTo(e.answer, 9)
    }
  })
  it('a full practice round with the stored answers scores 3, and a wrong answer is rejected', () => {
    expect(checkAnswer(lesson, 0, '12345')).toMatchObject({ ok: true, correct: false })
    let s = startPractice(lesson)
    for (const a of ['11','2','0']) s = next(lesson, submit(lesson, s, a))
    expect(s.phase).toBe('done')
    expect(score(s)).toBe(3)
  })
})
