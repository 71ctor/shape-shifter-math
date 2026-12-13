import { describe, it, expect } from 'vitest'
import { validateConcept, CATALOG_IDS } from '../src/content/schema.ts'
import { limits } from '../src/content/concepts/limits.ts'
import { derivative } from '../src/content/concepts/derivative.ts'
import { CONCEPTS } from '../src/content/index.ts'
import { lessonSteps, sceneOfExercise } from '../src/explorer/learn.ts'
import { expectedOf, startPractice, submit, next, scoreLine, NO_SLOPE, revealText } from '../src/explorer/practice.ts'
import { limitAt } from '../src/engine/limits.ts'
import { parseFunction } from '../src/engine/expression.ts'

const lim = (text: string, a: number) => {
  const f = parseFunction(text)
  if (!f.ok) throw new Error(f.message)
  return limitAt(f.fn, a)
}

describe('limits lesson', () => {
  it('passes the schema, is first in the picker, and is a prerequisite of the derivative lesson', () => {
    expect(validateConcept(limits, [...CATALOG_IDS])).toEqual({ ok: true })
    expect(CONCEPTS[0]).toBe(limits)
    expect(derivative.prerequisites).toContain('limits')
  })
  it('has all seven steps with a limit scene', () => {
    const steps = lessonSteps(limits)
    expect(steps.length).toBe(7)
    expect(steps.every((s) => s.scene.kind === 'limit')).toBe(true)
  })
  it('every exercise and worked example matches the engine', () => {
    expect(limits.exercises.length).toBe(4)
    for (const e of limits.exercises) {
      if (e.kind !== 'limit') throw new Error('limit exercise expected')
      const r = lim(e.expression, e.a)
      const expected = expectedOf(e)
      if (e.noLimit) {
        expect(['jump', 'infinite']).toContain(r.status)
        expect(expected.kind).toBe('none')
      } else {
        expect(r.value).toBeCloseTo(e.answer, 4)
        expect(expected.kind === 'value' && expected.value).toBeCloseTo(e.answer, 6)
      }
      expect(sceneOfExercise(e).kind).toBe('limit')
    }
    for (const e of limits.workedExamples) {
      if (e.kind !== 'limit') throw new Error('limit example expected')
      expect(lim(e.expression, e.a).value).toBeCloseTo(e.limit, 4)
    }
  })
  it('runs end to end with every right answer on the first try', () => {
    let s = startPractice(limits)
    for (const e of limits.exercises) {
      if (e.kind !== 'limit') throw new Error('limit exercise expected')
      s = submit(limits, s, e.noLimit ? NO_SLOPE : String(e.answer))
      expect(s.phase).toBe('answered')
      s = next(limits, s)
    }
    expect(scoreLine(s)).toBe('You got 4 of 4 right on the first try.')
  })
  it('never claims a limit when the sides disagree, and says about for numbers', () => {
    const jump = limits.exercises.findIndex((e) => e.kind === 'limit' && e.expression === 'abs(x)/x')
    expect(revealText(limits, jump)).toBe('There is no limit here. The two sides disagree.')
    expect(revealText(limits, 0)).toBe('The limit is about 2.')
  })
})
