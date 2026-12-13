import { describe, it, expect } from 'vitest'
import { chainRule as lesson } from '../src/content/concepts/chain-rule.ts'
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

describe('the chain rule lesson', () => {
  it('is listed, validates, and has 7 steps and 3 exercises', () => {
    expect(getConcept('chain-rule')).toBe(lesson)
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
  it('the rule agrees with the engine: g′(h(x)) times h′(x) for (3x + 1)^2', () => {
    const { fp } = both('(3x + 1)^2')
    for (const x of [-1, 0, 1, 2.5]) expect(fp(x)).toBeCloseTo(2 * (3 * x + 1) * 3, 9)
  })
  it('each stored answer equals what the engine finds', () => {
    for (const e of lesson.exercises) {
      const x = expectedOf(e)
      expect(x.kind).toBe('slope')
      if (x.kind === 'slope') expect(x.slope).toBeCloseTo(e.answer, 9)
    }
  })
  it('accepts right answers, rejects wrong ones, and a full round scores 3', () => {
    expect(checkAnswer(lesson, 0, '6')).toMatchObject({ ok: true, correct: true })
    expect(checkAnswer(lesson, 0, '3')).toMatchObject({ ok: true, correct: false })
    let s = startPractice(lesson)
    for (const a of ['6', '2', '8']) s = next(lesson, submit(lesson, s, a))
    expect(s.phase).toBe('done')
    expect(score(s)).toBe(3)
  })
})
