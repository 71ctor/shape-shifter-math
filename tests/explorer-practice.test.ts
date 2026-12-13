import { describe, it, expect } from 'vitest'
import { derivative as concept } from '../src/content/concepts/derivative.ts'
import { validateConcept } from '../src/content/schema.ts'
import { CONCEPTS } from '../src/content/index.ts'
import { CATALOG_IDS } from '../src/content/schema.ts'
import { expectedOf, checkAnswer, checkNoSlope, startPractice, submit, reveal, next, score, scoreLine, NO_SLOPE, MAX_TRIES } from '../src/explorer/practice.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { derivative } from '../src/engine/derivative.ts'
import { tangentAt } from '../src/engine/tangent.ts'

describe('the exercises in the content', () => {
  it('there are 5, they validate against the schema, and the mix is positive, negative, zero and no slope', () => {
    expect(concept.exercises.length).toBe(5)
    expect(validateConcept(concept, [...CATALOG_IDS, ...CONCEPTS.map((c) => c.id)])).toEqual({ ok: true })
    const kinds = concept.exercises.map((e) => {
      const x = expectedOf(e)
      return x.kind === 'none' ? 'none' : Math.abs(x.slope) < 1e-9 ? 'zero' : x.slope > 0 ? 'positive' : 'negative'
    })
    expect(new Set(kinds)).toEqual(new Set(['positive', 'negative', 'zero', 'none']))
  })
  it('each expected slope matches derivative and tangentAt, and the stored answer', () => {
    for (const e of concept.exercises) {
      const f = parseFunction(e.expression)
      if (!f.ok) throw new Error(e.expression)
      const d = derivative(f.tree)
      if (!d.ok) throw new Error(e.expression)
      const dfn = parseFunction(d.text)
      if (!dfn.ok) throw new Error(d.text)
      const t = tangentAt(f.fn, dfn.fn, e.x0)
      const x = expectedOf(e)
      if (e.noSlope) {
        expect(t.kind, e.prompt).not.toBe('tangent')
        expect(x.kind).toBe('none')
      } else {
        expect(t.kind, e.prompt).toBe('tangent')
        expect(x.kind).toBe('slope')
        if (t.kind === 'tangent' && x.kind === 'slope') {
          expect(x.slope).toBeCloseTo(t.slope, 12)
          expect(x.slope).toBeCloseTo(e.answer, 9)
          expect(dfn.fn(e.x0)).toBeCloseTo(e.answer, 9)
        }
      }
    }
  })
  it('every exercise has a hint written in the data', () => {
    for (const e of concept.exercises) expect(e.hint.length).toBeGreaterThan(10)
  })
})

describe('the no slope exercise', () => {
  const i = concept.exercises.findIndex((e) => e.noSlope)
  it('accepts the no slope button', () => {
    expect(checkNoSlope(concept, i)).toMatchObject({ ok: true, correct: true })
  })
  it('rejects every number, including 0, 1, -1 and 1/2', () => {
    for (const t of ['0', '1', '-1', '1/2', '0.0001']) expect(checkAnswer(concept, i, t), t).toMatchObject({ ok: true, correct: false })
  })
  it('the no slope button is wrong for an exercise that has a slope', () => {
    expect(checkNoSlope(concept, 0)).toMatchObject({ ok: true, correct: false })
  })
})

describe('a practice round', () => {
  const answers = ['-4', '4', '0', '-1', NO_SLOPE] as const
  it('five first-try answers score 5 of 5', () => {
    let s = startPractice(concept)
    for (const a of answers) {
      s = submit(concept, s, a)
      expect(s.phase).toBe('answered')
      s = next(concept, s)
    }
    expect(s.phase).toBe('done')
    expect(score(s)).toBe(5)
    expect(scoreLine(s)).toBe('You got 5 of 5 right on the first try.')
  })
  it('a wrong first try gives the hint from the data and keeps asking', () => {
    let s = startPractice(concept)
    s = submit(concept, s, '99')
    expect(s.phase).toBe('asking')
    expect(s.tries).toBe(1)
    expect(s.feedback).toContain(concept.exercises[0].hint)
  })
  it('a right answer on the second try is right but earns no point', () => {
    let s = startPractice(concept)
    s = submit(concept, s, '99')
    s = submit(concept, s, '-4')
    expect(s.phase).toBe('answered')
    expect(s.results[0]).toBe('later')
    expect(score(s)).toBe(0)
  })
  it('two wrong tries reveal the answer', () => {
    let s = startPractice(concept)
    s = submit(concept, s, '99')
    s = submit(concept, s, '98')
    expect(s.tries).toBe(MAX_TRIES)
    expect(s.phase).toBe('answered')
    expect(s.results[0]).toBe('revealed')
    expect(s.feedback).toContain('The slope is -4')
  })
  it('Show answer gives up on one exercise', () => {
    let s = startPractice(concept)
    s = reveal(concept, s)
    expect(s.results[0]).toBe('revealed')
    expect(s.feedback).toContain('-4')
  })
  it('text that is not an answer uses no try', () => {
    let s = startPractice(concept)
    s = submit(concept, s, 'x/2')
    expect(s.tries).toBe(0)
    expect(s.feedback).toMatch(/not an expression with x/)
    s = submit(concept, s, '')
    expect(s.tries).toBe(0)
  })
  it('a finished or answered round ignores further answers', () => {
    let s = submit(concept, startPractice(concept), '-4')
    expect(submit(concept, s, '99')).toBe(s)
    expect(reveal(concept, s)).toBe(s)
    expect(next(concept, startPractice(concept))).toEqual(startPractice(concept))
  })
  it('the no slope exercise reveals "no slope" after two wrong numbers', () => {
    let s = startPractice(concept)
    for (const a of ['-4', '4', '0', '-1']) s = next(concept, submit(concept, s, a))
    s = submit(concept, s, '1')
    s = submit(concept, s, '0')
    expect(s.results[4]).toBe('revealed')
    expect(s.feedback).toContain('no slope')
  })
  it('a mixed round scores only first tries', () => {
    let s = startPractice(concept)
    s = next(concept, submit(concept, s, '-4')) // right
    s = next(concept, reveal(concept, s)) // gave up
    s = submit(concept, s, '7'); s = next(concept, submit(concept, s, '0')) // later
    s = next(concept, submit(concept, s, '-1')) // right
    s = next(concept, submit(concept, s, NO_SLOPE)) // right
    expect(s.phase).toBe('done')
    expect(score(s)).toBe(3)
    expect(scoreLine(s)).toBe('You got 3 of 5 right on the first try.')
  })
})
