// Tests for the knowledge check (src/check.ts): predictions, scores, picked sets, saving.
import { describe, it, expect } from 'vitest'
import {
  revealAnswer, checkScore, newCheckSet, questionsFor, loadCheckSet, saveCheckSet, savedScore, CHECK_SET_SIZE,
} from '../src/check.ts'
import { CHECK_BANK } from '../src/questions.ts'
import { slopeAt, FUNCTIONS, transform } from '../src/maths.ts'

const fakeStore = () => {
  const data = new Map<string, string>()
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

describe('question banks', () => {
  it('has 12 questions per simulation, each with 4 different options and one valid answer', () => {
    for (const sim of ['transform', 'slope'] as const) {
      expect(CHECK_BANK[sim]).toHaveLength(12)
      expect(new Set(CHECK_BANK[sim].map((q) => q.prompt)).size).toBe(12)
      for (const q of CHECK_BANK[sim]) {
        expect(q.options).toHaveLength(4)
        expect(new Set(q.options).size).toBe(4)
        expect(q.answer).toBeGreaterThanOrEqual(0)
        expect(q.answer).toBeLessThan(4)
        expect(q.why.length).toBeGreaterThan(20)
      }
    }
  })

  it('has slope answers that agree with the slope maths', () => {
    const answer = (i: number) => CHECK_BANK.slope[i].options[CHECK_BANK.slope[i].answer]
    expect(answer(0)).toBe(String(slopeAt('square', 0)))
    expect(answer(3)).toBe(String(slopeAt('abs', 2)))
    expect(answer(4)).toBe('−4') // slope of x² at −2
    expect(answer(5)).toBe(String(slopeAt('sine', 0)))
    expect(slopeAt('abs', 0)).toBeNull() // "no single slope"
    expect(Math.abs(slopeAt('sine', CHECK_BANK.slope[2].demo.x!)!)).toBeLessThan(0.01) // "Show me" lands on a flat spot
  })

  it('has "Show me" cases that really show the answer for Simulation 1', () => {
    const show = (i: number) => {
      const d = CHECK_BANK.transform[i].demo
      return transform(FUNCTIONS[d.f].fn, d.params!)
    }
    expect(show(3)(0)).toBe(-2) // |x| − 2 has its corner at (0, −2)
    expect(show(10)(1)).toBe(2) // −(x − 1)² + 2 is highest at (1, 2)
    expect(show(6)(-2)).toBe(0) // |x + 2| has its corner at x = −2
  })
})

describe('revealAnswer (predict first)', () => {
  const q = CHECK_BANK.transform[0] // answer: "3 to the right"

  it('does not reveal anything before a prediction is picked', () => {
    expect(revealAnswer(q, null)).toBeNull()
    expect(revealAnswer(q, 7)).toBeNull()
    expect(revealAnswer(q, 1.5)).toBeNull()
  })

  it('says right or wrong, and always explains why', () => {
    const right = revealAnswer(q, 1)!
    expect(right.correct).toBe(true)
    expect(right.text).toContain('Why: ')
    const wrong = revealAnswer(q, 0)!
    expect(wrong.correct).toBe(false)
    expect(wrong.text).toContain('The answer is "3 to the right"')
  })
})

describe('picked sets, scores and saving', () => {
  it('picks 4 different questions', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const set = newCheckSet('slope', seeded(seed))
      expect(set.ids).toHaveLength(CHECK_SET_SIZE)
      expect(new Set(set.ids).size).toBe(CHECK_SET_SIZE)
      expect(set.choices).toEqual([null, null, null, null])
    }
  })

  it('counts right answers only', () => {
    const set = newCheckSet('slope', seeded(5))
    const answers = questionsFor('slope', set).map((q) => q.answer)
    expect(checkScore('slope', { ...set, choices: answers })).toBe(4)
    expect(checkScore('slope', { ...set, choices: [answers[0], null, (answers[2] + 1) % 4, answers[3]] })).toBe(2)
  })

  it('reloads the same set and answers, and keeps the two simulations separate', () => {
    const store = fakeStore()
    const set = { ...newCheckSet('transform', seeded(11)), choices: [null, null, null, null] as (number | null)[] }
    set.choices[0] = questionsFor('transform', set)[0].answer // one right answer
    saveCheckSet(store, 'transform', set)
    expect(loadCheckSet(store, 'transform', seeded(999))).toEqual(set)
    expect(savedScore(store, 'transform')).toEqual({ score: 1, answered: 1 })
    expect(savedScore(store, 'slope')).toEqual({ score: 0, answered: 0 })

    const slope = newCheckSet('slope', seeded(12))
    saveCheckSet(store, 'slope', slope)
    expect(loadCheckSet(store, 'transform', seeded(999))).toEqual(set) // not overwritten
  })

  it('picks a new set when the saved one is broken', () => {
    const store = fakeStore()
    for (const bad of ['{not json', '{"transform":{"ids":[1,1,2,3],"choices":[null,null,null,null]}}', '{"transform":{"ids":[1,2,3,40],"choices":[null,null,null,null]}}']) {
      store.setItem('shape-shifter-check-v2', bad)
      expect(loadCheckSet(store, 'transform', seeded(4))).toEqual(newCheckSet('transform', seeded(4)))
    }
  })
})
