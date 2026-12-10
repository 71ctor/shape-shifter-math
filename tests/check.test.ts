// Tests for the knowledge check (src/check.ts): predictions, scores, picked sets, saving.
import { describe, it, expect } from 'vitest'
import {
  checkScore, newCheckSet, questionsFor, loadCheckSet, saveCheckSet, savedScore, CHECK_SET_SIZE,
  noTries, tryPrediction, showAnswer, isRevealed, earnsPoint, feedbackText, type Tries,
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

describe('predict first, with retries', () => {
  const q = CHECK_BANK.slope[0] // slope of x² at 0: answer "0" (option 0)
  const wrong1 = 1
  const wrong2 = 2
  const play = (...picks: (number | null)[]): Tries => picks.reduce<Tries>((t, c) => tryPrediction(q, t, c), noTries())

  it('ignores a check with nothing picked, or an option that is not there', () => {
    for (const bad of [null, 7, 1.5]) expect(tryPrediction(q, noTries(), bad)).toEqual(noTries())
  })

  it('right on the first try: reveals the answer and the why, and scores a point', () => {
    const t = play(q.answer)
    expect(isRevealed(q, t)).toBe(true)
    expect(earnsPoint(q, t)).toBe(true)
    expect(feedbackText(q, t)).toBe(`Your prediction was right! Why: ${q.why}`)
  })

  it('wrong once: does not reveal the answer, gives the nudge, and lets them try again', () => {
    const t = play(wrong1)
    expect(isRevealed(q, t)).toBe(false)
    const text = feedbackText(q, t)
    expect(text).toBe(`Not quite. Try again. ${q.nudge}`)
    expect(text).not.toContain(q.why)
    expect(text).not.toContain(`"${q.options[q.answer]}"`)
    expect(tryPrediction(q, t, wrong1)).toBe(t) // the same wrong option cannot be tried twice
  })

  it('right on the second try: reveals, but no point', () => {
    const t = play(wrong1, q.answer)
    expect(isRevealed(q, t)).toBe(true)
    expect(earnsPoint(q, t)).toBe(false)
    expect(feedbackText(q, t)).toBe(`Right, on try 2. Why: ${q.why}`)
  })

  it('two wrong tries: reveals the answer and the why, no point, no more tries', () => {
    const t = play(wrong1, wrong2)
    expect(isRevealed(q, t)).toBe(true)
    expect(earnsPoint(q, t)).toBe(false)
    expect(feedbackText(q, t)).toBe(`The answer is "${q.options[q.answer]}". Why: ${q.why}`)
    expect(tryPrediction(q, t, q.answer)).toBe(t)
  })

  it('"Show answer" reveals without a point', () => {
    const t = showAnswer(play(wrong1))
    expect(isRevealed(q, t)).toBe(true)
    expect(earnsPoint(q, t)).toBe(false)
    expect(feedbackText(q, t)).toContain(`The answer is "${q.options[q.answer]}"`)
  })

  it('has a nudge for every question that never names the right option', () => {
    for (const sim of ['transform', 'slope'] as const) {
      for (const question of CHECK_BANK[sim]) {
        expect(question.nudge.length, question.prompt).toBeGreaterThan(15)
        expect(question.nudge.includes(question.options[question.answer]) && question.options[question.answer].length > 2, question.prompt).toBe(false)
      }
    }
  })
})

describe('picked sets, scores and saving', () => {
  it('picks 4 different questions with no tries yet', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const set = newCheckSet('slope', seeded(seed))
      expect(set.ids).toHaveLength(CHECK_SET_SIZE)
      expect(new Set(set.ids).size).toBe(CHECK_SET_SIZE)
      expect(set.tries).toEqual([noTries(), noTries(), noTries(), noTries()])
    }
  })

  it('scores 1 point only for right on the first try', () => {
    const set = newCheckSet('slope', seeded(5))
    const qs = questionsFor('slope', set)
    const other = (i: number) => (qs[i].answer + 1) % 4
    const tries: Tries[] = [
      { attempts: [qs[0].answer], shown: false }, // first try: 1 point
      { attempts: [other(1), qs[1].answer], shown: false }, // second try: 0
      { attempts: [other(2)], shown: true }, // Show answer: 0
      noTries(), // not answered
    ]
    expect(checkScore('slope', { ...set, tries })).toBe(1)
  })

  it('reloads the same set and tries, and keeps the two simulations separate', () => {
    const store = fakeStore()
    const base = newCheckSet('transform', seeded(11))
    const q0 = questionsFor('transform', base)[0]
    const set = { ...base, tries: [{ attempts: [q0.answer], shown: false }, ...base.tries.slice(1)] }
    saveCheckSet(store, 'transform', set)
    expect(loadCheckSet(store, 'transform', seeded(999))).toEqual(set)
    expect(savedScore(store, 'transform')).toEqual({ score: 1, answered: 1 })
    expect(savedScore(store, 'slope')).toEqual({ score: 0, answered: 0 })

    saveCheckSet(store, 'slope', newCheckSet('slope', seeded(12)))
    expect(loadCheckSet(store, 'transform', seeded(999))).toEqual(set) // not overwritten
  })

  it('picks a new set when the saved one is broken', () => {
    const store = fakeStore()
    const t = '{"attempts":[],"shown":false}'
    for (const bad of [
      '{not json',
      `{"transform":{"ids":[1,1,2,3],"tries":[${t},${t},${t},${t}]}}`, // repeated question
      `{"transform":{"ids":[1,2,3,40],"tries":[${t},${t},${t},${t}]}}`, // not in the bank
      `{"transform":{"ids":[1,2,3,4],"tries":[{"attempts":[9],"shown":false},${t},${t},${t}]}}`, // option 9
      `{"transform":{"ids":[1,2,3,4],"tries":[{"attempts":[1,1],"shown":false},${t},${t},${t}]}}`, // same try twice
    ]) {
      store.setItem('shape-shifter-check-v3', bad)
      expect(loadCheckSet(store, 'transform', seeded(4))).toEqual(newCheckSet('transform', seeded(4)))
    }
  })
})
